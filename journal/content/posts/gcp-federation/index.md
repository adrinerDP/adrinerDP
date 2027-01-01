---
title: "Google Cloud Workload Identity Federation의 인증과 권한 부여"
sharetitle: "Google Cloud Workload Identity Federation의 인증과 권한 부여"
draft: false
date: 2026-10-09T12:00:00+09:00
summary: "Pool과 Provider의 역할부터 속성 매핑, 외부 주체의 직접 접근과 서비스 계정 가장까지 GitHub Actions에서 사용하는 인증 경로를 정리했다."
cover: /art/gcp-federation.svg
category: Infrastructure
collection: cloud-identity
part: 3
---

Workload Identity Federation(WIF)은 외부에서 인증된 워크로드를 Google Cloud IAM이 식별할 수 있는 주체로 연동하는 방식이다. 워크로드는 여기서 사람의 로그인 없이 실행되는 애플리케이션이나 CI 작업을 말한다.

GitHub Actions에서 실행한 Job은 GitHub가 발급한 OIDC 토큰으로 자신의 신원을 증명한다. Google Cloud는 이 토큰을 검증한 뒤 Google API에 사용할 수 있는 단기 토큰으로 교환한다. 이 과정에서 외부 신원을 어떻게 구분하고, 어떤 리소스에 접근하도록 허용할지는 별도로 설정한다.

## Pool과 Provider

Workload Identity Pool은 외부 주체를 식별하는 이름 공간이다. Provider는 그 Pool에 연결할 외부 인증 시스템을 정의한다. OIDC Provider에는 발급자 주소, 허용할 audience, 클레임을 해석할 규칙과 수용 조건을 설정한다.

![프로젝트와 위치 아래에 Pool이 있고 그 안에 Provider가 있다. 인증 요청과 IAM 정책은 각기 다른 경로를 사용한다.](provider.svg)

배포 설정의 `workload_identity_provider`는 이 계층을 전부 포함한 리소스 이름이다. 맨 앞의 프로젝트 번호는 Pool을 소유한 프로젝트의 번호다. 배포할 리소스가 다른 프로젝트에 있어도 이 값은 그대로다.

한 Pool에 Provider를 여러 개 연결할 수 있다. 이때 외부 토큰의 `sub`가 같다고 같은 사람이나 같은 프로그램이라는 보장은 없다. 발급자마다 고유성을 보장하는 범위가 다르기 때문이다.

## 토큰을 교환할 때 쓰는 두 가지 audience

GitHub가 발급한 ID 토큰에도 `aud`가 있고 Google의 Security Token Service(STS)에 보내는 토큰 교환 요청에도 `audience`가 있다. 기본값을 쓰면 둘 다 같은 Provider를 가리켜서 둘을 왜 따로 받는지 헷갈리기 쉽다.

교환 요청의 audience는 Google이 어느 Provider 설정을 적용할지 결정하는 데 쓴다. 이 값을 따라가면 발급자 주소와 허용할 토큰의 조건을 알 수 있다. 한편 ID 토큰 안의 aud는 발급자가 서명한 값이다. Google은 선택한 Provider에서 이 값을 허용하는지 확인한다.

Provider에 허용 대상을 별도로 설정하지 않으면 기본적으로 해당 Provider의 전체 리소스 이름을 토큰의 대상으로 사용한다. 허용 대상을 따로 지정해도 STS 요청에서 Provider를 찾아가는 주소는 그대로다. 그래서 토큰 교환이 실패하면 우선 어느 Provider로 요청을 보냈는지 확인하고 그 Provider의 설정과 실제 토큰의 aud를 대조한다. 둘 중 한 군데만 보고서는 잘못된 값을 찾기가 어렵다.

## 매핑과 조건은 각각 무엇을 결정하나

Google Cloud는 외부에서 받은 클레임을 `assertion`으로 참조한다. 속성 매핑은 이 값을 Google Cloud에서 사용할 식별자와 속성으로 변환한다.

```text
google.subject = assertion.sub
attribute.repository_id = assertion.repository_id
```

`google.subject`는 Pool 안에서 주체를 식별한다. `attribute.repository_id`는 같은 저장소에서 실행된 작업을 묶어 권한을 줄 때 쓸 수 있다. 같은 Pool의 여러 Provider가 같은 subject나 같은 속성값을 만들어 낸다면 IAM에서 의도한 구분이 사라질 수 있다.

매핑은 값을 변환하는 규칙이다. 어떤 토큰을 받아들일지는 속성 조건에서 정한다. GitHub에서는 여러 조직이 같은 OIDC 발급자를 공유하므로 발급자 확인만으로는 조직을 특정할 수 없다. 다음은 특정 조직의 main 브랜치로 한정한 예다.

```text
assertion.repository_owner_id == '1700' &&
assertion.ref == 'refs/heads/main'
```

여기까지 통과하면 같은 조직에 속한 다른 저장소의 main에서도 토큰을 교환할 수 있다. 브랜치 이름만으로는 어떤 이벤트로 Job이 시작됐는지까지 알 수 없다. 그중 특정 저장소만 배포하도록 제한하는 건 IAM 정책에서 할 수 있다.

## IAM에서 외부 주체를 지정하는 방법

개별 subject는 `principal`로, 동일한 속성을 가진 주체 집합은 `principalSet`으로 표현한다. 위에서 매핑한 저장소 ID를 기준으로 권한을 주려면 IAM 멤버를 다음처럼 지정한다.

```text
principalSet://iam.googleapis.com/projects/123456789/locations/global/workloadIdentityPools/builds/attribute.repository_id/8200
```

여기서 `8200`은 배포를 허용할 저장소의 ID다. 토큰을 교환할 때 지정한 Provider 이름인 `github`는 경로에 없다. 처음에 Provider까지 지정해서 토큰을 교환했으니 권한도 그 안에서만 적용될 것 같지만 IAM에서 주체를 구분하는 범위는 Pool이다.

같은 Pool에 두 Provider를 연결하고 양쪽에서 저장소 번호를 같은 속성으로 매핑하면 어떻게 될까. 서로 다른 시스템이 발급한 번호는 우연히 같을 수도 있다. 양쪽 모두 수용 조건을 통과했다면 위의 속성으로 부여한 권한은 두 주체에 모두 적용될 수 있다.

여기서 매핑을 바꾸는 일이 생각보다 까다로워진다. IAM 정책을 한 줄도 수정하지 않고 이미 권한을 가진 집합의 구성원을 바꿀 수 있기 때문이다. 새 Provider를 추가할 때는 기존에 어떤 속성으로 권한을 줬는지 먼저 확인해야 한다. 식별자에 발급 체계를 구분할 수 있는 값을 포함시키거나 아예 신뢰하는 범위에 따라 Pool을 분리하는 방법도 있다.

## 직접 접근과 서비스 계정 가장

![외부 주체에 리소스 권한을 직접 주는 경로와 서비스 계정을 거치는 경로](grants.svg)

두 방식의 차이는 대상 API를 호출할 때 누구의 권한으로 요청하느냐다.

**직접 접근**에서는 Google Security Token Service(STS)로부터 받은 연합 토큰으로 API를 호출한다. 리소스의 IAM 정책에 외부 주체나 주체 집합을 직접 등록한다. 해당 API와 클라이언트가 연합 신원을 지원하는지 먼저 확인해야 한다.

**서비스 계정 가장(Service Account Impersonation)**에서는 연합 토큰으로 IAM Service Account Credentials API의 `generateAccessToken`을 호출한다. 반환된 서비스 계정의 액세스 토큰으로 대상 API를 호출한다. 보통 외부 주체에 서비스 계정의 Workload Identity User 역할(`roles/iam.workloadIdentityUser`)을 부여한다. 서비스 계정을 사용할 수 있는 권한과 그 계정이 리소스에 접근할 수 있는 권한이 각각 필요하다.

웹 배포를 분리할 때 썼던 인증 설정에도 Provider 경로와 서비스 계정 이메일이 같이 들어간다. [인증 Action](https://github.com/google-github-actions/auth)에서 `service_account` 한 줄을 빼면 직접 접근으로 바뀐다. 이때 외부 주체에 저장소 쓰기 권한을 따로 주지 않았다면 인증은 돼도 이미지를 올릴 수 없다. 기존 Artifact Registry Writer 역할은 여전히 서비스 계정에만 부여돼 있기 때문이다.

## 키 파일을 없앴는데 인증 파일이 생기는 이유

일부 인증 도구는 연동에 필요한 설정을 JSON 파일로 만들어 애플리케이션에 넘긴다. 이전에 서비스 계정 키를 읽던 코드가 그대로 동작하니 파일 안의 키를 주기적으로 갈아 주는 것처럼 보이기도 한다.

외부 계정 설정에는 어느 Provider에 토큰을 제시할지, 원본 토큰을 어디서 구할지, 어떤 주소로 교환을 요청할지 등이 들어간다. 서비스 계정으로 접근하는 경우에는 그 계정의 단기 액세스 토큰을 요청할 주소도 들어간다. 인증 라이브러리는 이 설정을 읽고 실제로 자격 증명이 필요할 때 요청을 보낸다.

그래서 단기 토큰이 만료된 뒤에도 작업을 계속하려면 원본 토큰을 다시 구할 수 있어야 한다. 실행 초기에 받은 토큰 문자열을 파일에 한 번 써 둔 경우와 매번 발급자에게 새 토큰을 요청할 수 있는 경우의 차이가 이때 드러난다. GitHub Actions에서 만든 설정 파일을 다음 Job으로 복사해도 앞선 Job의 토큰 발급 권한까지 옮겨지지는 않는다.

개인 키가 없더라도 이 파일을 공개해도 된다고 판단하긴 이르다. 생성 도구에 따라 원본 토큰을 요청하는 데 쓰는 인증 정보가 포함될 수 있다. 또 파일에 적힌 주소로 인증 라이브러리가 요청을 보내므로 파일을 누가 만들고 수정할 수 있는지도 중요하다.

## 어느 요청에서 실패했는가

| 실패한 단계 | 우선 확인할 설정 |
|---|---|
| STS 토큰 교환 | 대상 Provider, 발급자, audience, 속성 조건 |
| 서비스 계정 토큰 발급 | IAM Credentials API 활성화 여부와 서비스 계정의 IAM 정책 |
| 이미지 업로드 | 실제 요청 주체와 대상 저장소의 IAM 정책 |

마지막 단계에서 여러 저장소가 같은 서비스 계정을 쓰면 그 계정에 부여한 권한을 공유한다. 배포 권한을 저장소마다 분리하고 싶다면 직접 접근에서 외부 주체별로 역할을 지정하거나 서비스 계정도 분리해야 한다. [Google Cloud WIF의 권한 부여 방식](https://cloud.google.com/iam/docs/workload-identity-federation)
