---
title: "EventEmitter와 RxJS의 이벤트 전달 방식"
sharetitle: "EventEmitter와 RxJS의 이벤트 전달 방식"
draft: false
date: 2026-11-08T12:00:00+09:00
summary: "앱이 꺼져 있을 때 알림을 누르면 화면을 열 코드가 뒤늦게 실행된다. 클릭을 알릴 때는 Subject를, 화면 이동을 요청할 때는 ReplaySubject를 썼다."
cover: /art/before-subscribe.svg
category: Engineering
collection: coding-principles
part: 5
---

이벤트를 발행한 시점과 구독을 시작한 시점의 순서에 따라 같은 코드가 받는 값이 달라진다. 앱이 꺼져 있을 때 누른 알림을 생각해 보자. 클릭을 전달받은 시점에는 그 알림에 해당하는 화면을 열 코드가 아직 실행되지 않았을 수 있다.

모바일 앱에서 알림 클릭을 전달할 때는 RxJS의 Subject를, 화면 이동 요청을 전달할 때는 ReplaySubject(1)을 사용했다. 둘의 차이를 설명하려면 먼저 이벤트 발행과 구독의 관계부터 구분해야 한다.

## EventEmitter와 Subject

Node.js의 [EventEmitter](https://nodejs.org/api/events.html#class-eventemitter)는 이벤트 이름에 리스너를 등록하고 emit을 호출하면 그 시점에 등록된 리스너를 동기적으로 호출한다. 구독 전에 발행한 값은 보관하지 않는다.

RxJS의 Observable은 구독하는 쪽에서 시간에 따라 전달되는 값과 오류, 완료를 관찰할 수 있는 인터페이스다. Observable마다 구독 시점에 새 작업을 시작할 수도 있고, 이미 실행 중인 작업을 여러 구독자가 공유할 수도 있다.

Subject는 여러 구독자에게 값을 전달하는 Observable이면서 외부에서 next를 호출해 값을 넣을 수도 있다. 기본 Subject도 이전 값을 저장해 두지 않는다. 이벤트를 놓치고 있는 코드에서 EventEmitter를 Subject로 교체하는 것만으로는 수신 시점이 달라지지 않는다.

## 구독자가 둘이면 작업도 두 번 실행될까

같은 Observable을 두 군데서 구독할 때 실행 횟수를 알려면 데이터를 만드는 코드가 어디 있는지부터 봐야 한다.

구독할 때 실행되는 함수 안에서 네트워크 요청을 시작한다면 같은 Observable을 두 번 구독해도 요청이 두 번 나간다. 첫 번째 구독자가 중간에 구독을 해제했을 때 두 번째 요청은 그대로 실행될 수 있다. 구독마다 데이터 생산을 새로 시작하는 이런 방식을 보통 cold Observable이라고 부른다.

반대로 푸시 SDK에서 이미 발생하고 있는 클릭은 구독자 수와 관계없이 발생한다. 이 입력을 하나의 Subject에 넣으면 그 시점에 구독하고 있는 여러 곳에서 같은 입력을 받는다. 이런 식으로 하나의 실행에서 나온 값을 여러 구독자에게 전달하는 걸 멀티캐스트라고 한다.

그런데 Subject 뒤에 붙인 변환까지 한 번만 실행되는 건 아니다. 같은 Subject에서 받은 값을 변환하고 구독하는 코드가 두 곳에 있으면 변환도 각각 실행된다. 특히 요청을 구분할 순번을 여기서 만들면 하나의 클릭에 서로 다른 번호가 붙을 수 있다. 한 번만 정해져야 하는 값은 여러 구독자에게 나눠 주기 전에 만들어 두는 게 좋다.

## ReplaySubject의 버퍼

ReplaySubject는 지정한 범위의 값을 보관했다가 새 구독자에게 전달한다. `ReplaySubject(1)`의 1은 전달 횟수의 제한이 아니라 버퍼에 남길 값의 개수다.

RxJS 7에서 A를 발행하고 구독한 뒤 B를 발행했다. 이어서 첫 구독을 해제하고 새로 구독했다.

```js
const { Subject, ReplaySubject } = require('rxjs')

for (const taps of [new Subject(), new ReplaySubject(1)]) {
  const seen = []
  taps.next('A')

  const first = taps.subscribe(id => seen.push(id))
  taps.next('B')
  first.unsubscribe()

  const second = taps.subscribe(id => seen.push(id))
  second.unsubscribe()
  console.log(seen)
}
```

```text
[ 'B' ]
[ 'A', 'B', 'B' ]
```

두 번째 결과의 마지막 B는 새로 발행한 값이 아니다. 두 번째 구독을 시작하는 시점에 버퍼에서 다시 전달된 값이다. 첫 구독을 해제하면 구독자 목록에서 빠지지만 살아 있는 ReplaySubject의 버퍼는 그대로 남는다. [ReplaySubject 구현](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/ReplaySubject.ts)

## 상태의 재생과 명령의 소비

현재 선택된 화면을 알려주는 상태는 새로 붙은 컴포넌트도 바로 받을 수 있어야 한다. 특정 화면을 열어 달라는 명령은 이미 실행한 요청인지 확인해야 한다. 같은 값을 보관하더라도 다시 전달됐을 때 취해야 할 동작이 다르다.

푸시를 눌러서 화면을 한 번 열었다면 구독자가 다시 마운트됐다고 같은 화면을 또 열면 곤란하다. 그렇다고 목적지가 같다는 이유로 무시하면 유저가 나중에 같은 알림을 직접 다시 눌러도 열리지 않는다. 목적지를 식별하는 값과 이동 요청을 식별하는 값이 따로 필요하다.

앱에서는 SDK의 클릭 데이터를 어댑터에서 정규화하고, 구독자가 준비되기 전의 입력은 따로 보관했다. 이동 요청에는 발행 지점에서 순번을 붙였다. 별도로 저장해 둔 요청은 실행하거나 폐기했을 때 그 결과를 보관한 쪽에도 알려준다.

알림을 연달아 두 번 눌렀는데 화면이 아직 준비되지 않았다면 버퍼 크기 1로는 마지막 요청만 남는다. 둘 다 처리해야 한다면 별도 대기열이 필요하다. 반대로 마지막 요청만 유효하다면 따로 저장해 둔 쪽에서도 앞선 요청을 폐기해야 한다. 앱 프로세스의 종료를 넘어 보존할 값은 구독의 생명주기와 분리해서 관리해야 한다.

## RxJS를 쓰면 무엇을 더 표현할 수 있나

내가 RxJS를 고려하는 기준은 스트림 사이의 시간 관계가 동작을 결정하는지다. 입력이 올 때마다 등록된 함수를 호출하는 정도면 EventEmitter로도 충분하다. 입력에 따라 다른 구독을 시작하고, 다음 입력이 오면 앞선 구독을 종료해야 할 때는 연산자가 그 관계를 직접 표현해 준다.

`switchMap`은 바깥 스트림에서 새 값이 들어오면 이전 내부 구독을 해제하고 새 내부 스트림을 구독한다. 이전 값부터 순서대로 모두 처리해야 하면 `concatMap`을, 진행 중에 들어오는 추가 입력을 무시해도 되면 `exhaustMap`을 검토할 수 있다.

구독 해제는 해당 구독으로 결과를 더 받지 않겠다는 뜻이다. 실제 네트워크 연결을 닫는지는 내부 Observable이 해제 시점에 수행할 정리 작업에 달려 있다. 연결을 닫더라도 서버가 이미 시작한 작업까지 취소된다는 보장은 없다.

## 오류가 나면 다음 입력도 받을 수 있을까

RxJS에서는 오류와 완료가 모두 해당 구독을 끝낸다. 화면 이동 요청을 받아 필요한 데이터를 불러오는 도중 오류가 바깥 스트림까지 전달되면 그 뒤에 알림을 눌러도 기존 구독에서는 새 입력을 받지 못한다. 네트워크 요청 하나가 실패했는데 알림을 듣던 코드까지 같이 끝난 셈이다.

그래서 `catchError`를 어디에 두는지 본다. 입력마다 새로 시작하는 내부 Observable에서 오류를 처리하고 그 작업만 종료하면 바깥에서는 다음 입력을 계속 받을 수 있다. 전체 스트림 뒤에서 오류를 처리하고 빈 Observable로 교체하면 대체한 스트림이 완료되면서 해당 구독도 끝난다. 로그에는 같은 오류가 한 번 찍히는데 다음 클릭을 받는 동작은 달라진다.

재시도도 마찬가지다. `retry`는 오류가 난 쪽을 다시 구독한다. 구독하면 요청이 시작되는 Observable을 다시 구독하면 같은 요청을 시도할 수 있다. 클릭을 기다리는 Subject를 다시 구독하는 것만으로는 이미 지나간 클릭이 돌아오지 않는다. 반대로 마지막 요청을 보관해 둔 ReplaySubject라면 구독하는 즉시 같은 입력을 다시 받을 수 있다.

## 구독 구간을 테스트하는 방법

RxJS의 TestScheduler는 가상 시간으로 이벤트의 발생 순서와 구독 간격을 검사할 수 있다. 아래 테스트에서 각 문자는 한 프레임이고 `|`는 완료, `^`는 구독 시작, `!`는 구독 해제다.

```js
const { TestScheduler } = require('rxjs/testing')
const { switchMap } = require('rxjs')
const assert = require('node:assert/strict')

new TestScheduler((a, b) => assert.deepEqual(a, b))
  .run(({ hot, cold, expectObservable, expectSubscriptions }) => {
    const selected = hot('-a--b----|')
    const a = cold('-----x|')
    const b = cold('--y|')
    const result = selected.pipe(switchMap(id => id === 'a' ? a : b))

    expectObservable(result).toBe('------y--|')
    expectSubscriptions(a.subscriptions).toBe('-^--!')
    expectSubscriptions(b.subscriptions).toBe('----^--!')
  })
```

A는 1번 프레임에 시작해서 다섯 프레임 뒤에, B는 4번 프레임에 시작해서 두 프레임 뒤에 결과를 내도록 했다. 둘 다 6번 프레임이다. A 쪽은 4번 프레임에서 구독이 끝나서 B의 y만 남는다. 출력만 검사하면 A를 끝까지 구독해 놓고 x만 걸러 내는 구현도 통과한다. 마지막 두 줄 덕분에 그 경우를 구분할 수 있다. 여기서 확인한 건 구독이 끝난 시점까지다. 실제 앱에서 서버 연결이 닫혔는지 보려면 구독을 해제할 때 호출되는 정리 코드까지 확인해야 한다.
