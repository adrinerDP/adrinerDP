---
title: "GitHub Actions의 Self-hosted Runner와 자동 확장"
sharetitle: "GitHub Actions의 Self-hosted Runner와 자동 확장"
draft: false
date: 2026-04-26T12:00:00+09:00
summary: "Runner 등록, Job 배정, 실행 환경의 생명주기를 기준으로 ARC와 RunsOn, Backmesh의 운영 방식을 비교한다."
cover: /art/self-hosted-runners.svg
category: Infrastructure
collection: github-runners
part: 1
---

GitHub Actions에서 Runner는 Job을 받아 Step을 순서대로 실행하는 프로그램이다. Self-hosted Runner를 쓴다는 건 이 프로그램이 실행될 환경을 직접 마련한다는 뜻이다. 작업이 끝난 뒤 장비를 재사용할지, 필요할 때 몇 대까지 늘릴지는 별개로 결정할 수 있다.

사무실에 있는 Mac과 Mac mini는 내가 직접 관리하는 앱 전용 Runner다. 웹 빌드에는 GKE에 설치한 Actions Runner Controller(ARC)를 썼다. 양쪽 모두 Self-hosted Runner지만 유지하는 상태의 범위가 다르다.

## Job이 배정되는 조건

`runs-on`은 Job을 실행할 수 있는 Runner의 조건을 지정한다. 일반 Self-hosted Runner에 라벨을 여러 개 지정해 요청하면 모든 라벨이 일치해야 한다. ARC를 쓸 때는 Runner Scale Set 이름으로도 작업을 보낼 수 있다. Runner Group까지 지정했다면 해당 그룹에 속하고 그 저장소에서 사용할 수 있어야 한다.

라벨이 일치해도 Runner가 오프라인이거나 다른 Job을 실행 중이면 바로 할당할 수 없다. 같은 컴퓨터에 여러 Runner 프로세스를 설치하면 동시에 여러 Job을 받을 수 있지만 CPU와 디스크, 설치된 개발 도구를 공유한다.

앱 빌드에서 같은 라벨을 붙인 Mac들이 서로 대체 가능하려면 실제 Job에서 선택되는 Xcode와 SDK가 같아야 한다. `xcode-select -p`로 확인한 시스템 기본 경로가 같아도 프로세스에서 `DEVELOPER_DIR`를 따로 지정할 수 있다. 그래서 버전 차이를 확인할 때는 Runner 프로세스 안에서 `xcodebuild -version`과 `xcrun --sdk iphoneos --show-sdk-version`도 같이 본다.

## Ephemeral Runner가 보장하는 것

일회용 Runner는 Job 한 건을 처리한 뒤 등록이 해제된다. 이때 GitHub에 등록한 Runner, 실행 중인 프로세스, 작업 파일이 저장된 디스크의 수명은 서로 다르다.

Kubernetes에서 Pod을 삭제하면 컨테이너의 쓰기 계층은 사라진다. 다음 Pod이 같은 노드에 배치돼 같은 경로를 마운트하면 앞선 빌드의 캐시를 그대로 읽을 수 있다. 실행마다 새 VM을 띄워도 외부에서 복원한 캐시나 공용 저장소까지 초기화되는 건 아니다. 어떤 작업끼리 캐시를 공유할지는 따로 정해야 한다.

웹 빌드에서 내가 유지하려고 했던 상태는 패키지 저장소와 빌드 결과였다. Node.js와 브라우저 같은 도구는 Runner 이미지에 넣고 이미지 버전으로 관리했다. 설치된 도구의 버전과 이전 빌드의 결과가 각각 어디에서 왔는지 구분할 수 있다.

일회용으로 운영하면서도 다음 빌드에 넘기고 싶은 파일은 꽤 많다. 이때 캐시를 어디까지 공유할지는 그 파일을 다시 사용할 수 있는 조건에 달려 있다.

패키지 매니저는 같은 버전의 패키지를 여러 프로젝트에서 가져다 쓸 수 있다. 빌드 결과는 같은 커밋에서도 빌드에 사용한 환경 변수나 도구 버전에 따라 달라진다. 캐시 키를 소스 코드만 가지고 계산했다면 배포 환경이 바뀌었는데 이전 환경의 설정이 들어간 파일을 그대로 가져올 수도 있다.

그리고 캐시를 공유하는 순간 한 Job이 쓴 파일을 다음 Job이 읽게 된다. 특히 실행 파일을 캐시에서 그대로 가져다 쓴다면 어느 작업에 쓰기 권한을 줄지부터 정해야 한다. Pod을 매번 새로 띄워도 이 경로는 계속 남는다.

## ARC가 Runner 수를 조절하는 과정

![GitHub의 작업 수요가 ARC Listener와 Controller를 거쳐 Kubernetes의 Runner Pod으로 이어지는 과정](arc.svg)

ARC에서 Runner Scale Set은 같은 설정으로 생성할 Runner의 집합이다. Listener는 GitHub Actions 서비스에 HTTPS long polling 요청을 보내 새 작업을 기다린다. Runner를 0개까지 줄여도 작업 수요를 받을 수 있는 이유다.

Listener가 `Job Available` 메시지를 받으면 확장 가능한 범위를 확인하고 EphemeralRunnerSet의 목표 개수를 조절한다. Controller는 현재 개수와 목표 개수의 차이만큼 일회용 Runner 리소스를 만들고 Pod을 생성한다. 실제 Job은 Pod 안의 Runner가 등록을 끝낸 뒤에야 실행된다. [ARC의 구성과 동작 순서](https://docs.github.com/en/actions/concepts/runners/actions-runner-controller)

여기서 Listener와 Runner의 수명도 갈린다. 작업이 없는 동안 Runner Pod을 전부 내려도 Listener는 남아 있다. 다만 Listener까지 빌드 전용 노드에서만 실행할 수 있게 해 두면 그 노드 풀을 0대까지 줄이기 어렵다.

## 유휴 Runner를 몇 대 둘까

빌드를 시작하기까지 걸리는 시간을 줄이려면 어느 단계까지 미리 준비해 둘지를 정해야 한다. 노드만 미리 확보해 두면 VM을 만들고 클러스터에 등록하는 시간은 줄일 수 있다. Runner 이미지가 그 노드에 없다면 이미지를 받는 시간은 남는다. 등록까지 끝난 Runner를 대기시키면 Job을 바로 배정할 수 있다.

ARC의 Scale Set에서 `minRunners`는 유휴 상태로 유지하려는 Runner 수다. 작업이 할당되면 할당된 작업 수에 유휴 목표를 더해 필요한 Runner 수를 계산한다. 상한에 여유가 있으면 새 Runner를 만들어 빈자리를 채운다. `maxRunners`에는 작업 중인 Runner도 포함되기 때문에 상한에 가까워질수록 대기시켜 둘 수 있는 수가 줄어든다.

그래서 하루 동안 Job이 몇 건이었는지만으로 적정 대수를 정하기 어렵다. 다음 Runner가 준비되기 전에 몇 건이 더 들어오는지가 중요하다. 특히 PR 하나에 테스트를 여러 개 병렬로 실행하면 요청이 거의 동시에 들어온다. 이때 일부 Job만 바로 시작한다고 PR을 머지할 수 있는 시각이 그만큼 당겨지진 않는다.

PR을 올린 뒤 기다리는 시간을 줄이고 싶다면 필수 검사 중 가장 늦게 끝난 Job부터 살펴본다. 오래 걸리는 테스트가 계속 늦게 배정된다면 그 테스트를 먼저 실행할 여지를 찾아볼 만하다. 반대로 실행 시간이 짧은 작업들이 한참 줄을 서 있다면 Job마다 공통으로 하는 준비 작업을 합치는 쪽이 나을 수 있다. 같은 병렬화 설정도 Runner를 얼마나 빨리 추가할 수 있느냐에 따라 결과가 달라진다.

## 대기 시간과 빌드 시간을 분리해서 측정하기

워크플로의 첫 Step에서 시간을 기록하면 GitHub가 작업을 배정하고 Runner가 준비되기까지의 시간이 빠진다. 이 구간을 보려고 Controller와 Listener의 지표를 수집하도록 설정했다.

| 구간 | 확인할 기록 |
|---|---|
| Job 대기 | GitHub의 대기 진입 및 실행 시작 시각 |
| Runner 생성 | Scale Set 목표 수 변경과 Pod 생성 시각 |
| 배치와 준비 | PodScheduled, 이미지 다운로드, 컨테이너 시작 이벤트 |
| 빌드 | 의존성 설치, 컴파일, 테스트의 Step별 시간 |

Job 대기 시간에는 Runner 생성과 배치 시간이 이미 포함될 수 있다. 위의 시간을 전부 더하면 중복된다. 새 노드가 필요했던 실행과 기존 노드에서 시작한 실행을 구분해야 하는 이유도 같다. 둘을 섞어서 평균을 내면 빌드 도구를 바꾼 영향과 유휴 장비 수를 바꾼 영향을 구별하기 어렵다.

## Runner 운영 방식의 차이

ARC를 선택하면 실행 단위는 Pod이고 그 아래 노드의 확장은 클러스터에서 담당한다. 웹 빌드에서 사내망에 있는 서비스에 접근해야 했기 때문에 기존 클러스터의 네트워크를 활용할 수 있다는 점이 컸다.

[RunsOn](https://runs-on.com/)은 내 AWS 계정에 Job마다 EC2 인스턴스를 띄우는 방식으로 썼다. 작업 단위로 VM을 분리할 수 있고 라이선스와 AWS 자원 비용을 별도로 부담한다. 같은 AWS 환경에서 확장 로직까지 직접 관리하려면 GitHub 이벤트와 Lambda를 이용하는 오픈소스 [Terraform AWS GitHub Runner](https://github.com/github-aws-runners/terraform-aws-github-runner)도 있다.

팀에 공유했던 [Backmesh](https://backmesh.com/labels/)는 실행 환경의 사양을 라벨로 조합할 수 있다. OS와 아키텍처, vCPU, 메모리 비율, Spot 사용 여부 등을 Job별로 지정할 수 있다. ARC에서도 사양이 다른 Scale Set을 여럿 운영할 수 있는데 이 경우에는 운영자가 각 구성과 유휴 수량을 관리한다.

기존 웹 빌드를 다른 환경으로 옮길 때는 VM 기동 시간에 더해 내부 서비스에 접근하는 경로와 컨테이너 이미지를 전송할 리전까지 달라진다. 아직 이전을 검토하는 단계라 세 환경의 빌드 시간이나 비용을 같은 조건에서 비교한 결과는 없다.
