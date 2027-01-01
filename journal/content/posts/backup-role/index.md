---
title: "IRSA로 Pod에 AWS 권한을 부여하는 원리"
sharetitle: "IRSA로 Pod에 AWS 권한을 부여하는 원리"
draft: false
date: 2026-02-08T12:00:00+09:00
summary: "Kubernetes의 Service Account 토큰으로 AWS 자격 증명을 발급받는 과정과 SDK가 실제로 사용할 자격 증명을 선택하는 기준을 살펴본다."
cover: /art/backup-role.svg
category: Infrastructure
collection: cloud-identity
part: 1
---

IRSA(IAM Roles for Service Accounts)는 Kubernetes의 Service Account를 AWS IAM Role에 연결해 Pod 안에서 실행되는 프로그램에 AWS 권한을 부여하는 방식이다.

IRSA를 설정하면 애플리케이션에 AWS 키를 직접 넣어주지 않아도 된다. 그렇다고 S3가 Kubernetes의 토큰을 받아주는 건 아니다. S3에 요청을 보낼 때는 여전히 AWS 키로 서명한다. 그 키를 발급받을 때 Kubernetes의 토큰을 쓴다.

## 권한을 부여하는 단위

EC2 인스턴스에 IAM Role을 연결하면 그 인스턴스에서 실행되는 프로그램은 인스턴스 메타데이터 서비스(IMDS)를 통해 임시 자격 증명을 받아올 수 있다. 여러 Pod이 한 노드를 공유하는 Kubernetes에서는 이 방식을 그대로 쓰기 어렵다. 노드의 IMDS에 접근할 수 있는 Pod은 같은 역할의 권한을 사용할 수 있기 때문이다.

Kubernetes에서는 Pod을 어떤 Service Account로 실행할지 정할 수 있다. IRSA를 쓰면 이 Service Account를 기준으로 AWS 권한을 나눌 수 있다. 같은 노드에 배치돼 있어도 서로 다른 권한을 부여할 수 있고, 같은 명세로 새 Pod을 다른 노드에 띄워도 쓸 수 있는 역할은 유지된다.

여기서 흔히 Pod별로 권한을 준다고 하는데 정확히는 신뢰 정책이 어떤 주체를 허용하는지에 달렸다. 같은 Service Account를 쓰는 Pod들은 대개 같은 역할을 요청할 수 있다. Service Account를 나눠도 노드의 IMDS에 접근할 수 있으면 노드 역할의 자격 증명을 따로 얻을 가능성은 남는다. [AWS가 설명하는 IRSA의 격리 조건](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)

## Kubernetes의 신원을 AWS가 검증하는 방법

두 시스템의 계정은 별개다. Kubernetes에서 Service Account를 만들거나 RBAC로 권한을 줘도 AWS IAM에는 아무 변화가 없다. 대신 AWS에 미리 등록해 둔 발급자가 신원을 증명하면 그 결과를 신뢰하도록 설정할 수 있다. 이런 방식을 신원 연동(Identity Federation)이라고 한다.

IRSA에서는 클러스터가 OpenID Connect(OIDC) 발급자 역할을 한다. Kubernetes API 서버가 Service Account에 대해 서명된 JWT를 발급한다. JWT에는 누가 누구를 위해 발급했는지, 어디에 제시할 수 있고 언제 만료되는지가 들어 있다. 각각의 항목을 클레임이라고 한다.

AWS가 Kubernetes API에 매번 계정을 조회할 필요는 없다. IAM에 등록된 발급자의 OIDC 메타데이터를 통해 공개 키 목록(JWKS)의 위치를 알 수 있고, 해당 키로 토큰에 붙은 서명을 검증할 수 있다.

서명이 유효하다는 건 그 발급자가 토큰의 내용을 보증한다는 뜻이다. 그 주체에게 어떤 역할을 허용할지는 AWS에서 별도로 결정한다.

## IAM Role의 신뢰 정책

시대생에서 PostgreSQL 백업 작업에 IRSA를 적용했다. 백업용 Service Account 하나에만 역할을 허용하려면 토큰에서 세 가지를 확인해야 한다.

- `iss`(issuer)는 클러스터의 OIDC 발급자 URL이다. 같은 계정 이름이라도 누가 토큰을 발급했는지 구분한다.
- `sub`(subject)는 발급자가 식별한 주체다. database 네임스페이스의 backup 계정이면 `system:serviceaccount:database:backup`이다.
- `aud`(audience)는 토큰을 받아 사용할 대상이다. IRSA에서는 `sts.amazonaws.com`을 확인한다.

IAM Role의 신뢰 정책에서 `Principal.Federated`로 발급자에 해당하는 IAM OIDC Provider를 지정한다. 허용할 작업은 `sts:AssumeRoleWithWebIdentity`다. `Condition`에서는 발급자 URL에서 `https://`를 뺀 값에 `:sub`와 `:aud`를 붙인 키로 값을 비교한다. [AWS의 신뢰 정책 원문](https://docs.aws.amazon.com/eks/latest/userguide/associate-service-account-role.html)

여기서 `sub`만 보면 클러스터 식별자가 없다. 새 클러스터에 네임스페이스와 계정을 똑같이 만들면 `sub`는 같아도 `iss`가 달라질 수 있다. 클러스터를 교체한 뒤 기존 매니페스트를 그대로 썼는데 역할을 얻지 못한다면 두 값이 모두 일치하는지 확인해야 한다.

## Pod이 생성될 때와 애플리케이션이 실행될 때

내가 구성한 환경에서는 IRSA 설정을 Pod에 주입하는 Amazon EKS Pod Identity Webhook을 설치했다. 이름이 비슷한 EKS Pod Identity는 별도의 인증 방식이다. Webhook은 Pod을 생성하는 시점에 Service Account의 `eks.amazonaws.com/role-arn` annotation을 읽고 Pod 명세에 다음 설정을 추가한다.

- `AWS_ROLE_ARN`은 SDK가 요청할 IAM Role을 지정한다.
- `AWS_WEB_IDENTITY_TOKEN_FILE`은 토큰 파일의 경로를 지정한다.
- projected volume은 kubelet이 발급받은 Service Account 토큰을 그 경로에 제공한다.

이 설정은 생성된 Pod의 명세에서 확인할 수 있다. Service Account의 annotation을 바꿔도 이미 생성된 Pod의 환경 변수가 다시 작성되지는 않는다.

![Kubernetes에서 발급한 토큰을 SDK가 STS에 제시하고 임시 자격 증명으로 S3 요청에 서명하는 과정](exchange.svg)

프로그램이 AWS 자격 증명을 필요로 할 때 SDK가 토큰 파일을 읽어 Role ARN과 함께 STS에 전달한다. [AssumeRoleWithWebIdentity](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRoleWithWebIdentity.html)는 이 호출 자체에 기존 AWS 키를 요구하지 않는다. 그래서 컨테이너를 띄우기 전에 AWS 키를 준비할 필요가 없다.

STS는 검증을 마치면 Access Key ID, Secret Access Key, Session Token과 만료 시각을 반환한다. SDK는 이 자격 증명을 재사용한다. S3에 파일을 하나 올릴 때마다 STS에 요청을 보낼 필요는 없다.

S3 요청을 추적할 때는 여기서 발급된 역할 세션을 보게 된다. 여러 Service Account가 같은 역할을 맡을 수 있다면 역할 이름만으로 어느 작업에서 파일을 올렸는지 구분하기 어렵다. 그럴 땐 STS가 세션을 발급한 기록까지 거슬러 올라가야 한다.

그래서 역할을 나눌 때는 필요한 권한이 같은지와 나중에 따로 회수할 일이 있는지를 같이 본다. 백업 작업을 중단할 때 다른 작업의 쓰기 권한까지 없어지면 곤란하다. 반대로 역할을 잘게 나눠도 여러 작업이 같은 Service Account를 쓰고 각 역할이 모두 그 계정을 신뢰한다면 어느 작업이 어떤 역할을 맡을 수 있는지는 그대로다.

여기까지 생각하면 클러스터에서 누가 Pod을 만들 수 있는지도 중요해진다. 해당 네임스페이스에 임의의 Pod을 만들고 백업용 Service Account를 지정할 수 있으면 그 Pod에서도 같은 토큰을 받을 수 있다. IAM에서 허용할 subject를 하나로 좁힌 다음에는 그 subject로 코드를 실행할 수 있는 사람과 배포 시스템까지 확인해야 한다.

## 서로 다른 두 만료 시각

Service Account 토큰은 kubelet이 갱신한다. 임시 자격 증명은 AWS SDK의 자격 증명 공급자가 갱신한다. 토큰 파일이 교체됐다고 이미 발급된 AWS 세션이 그 시점에 끝나지는 않는다.

한 번 실행하고 끝나는 백업에서는 이 차이가 잘 드러나지 않는다. 장시간 실행되는 서버에서 시작 시점에 발급받은 임시 키를 복사해 고정값으로 사용하면 첫 요청은 성공해도 세션이 만료된 뒤에는 실패한다. 토큰 파일이 정상적으로 갱신되고 있어도 마찬가지다.

## 실제로 어떤 자격 증명을 사용했나

IRSA를 적용하고 백업 파일이 올라온 것만으로는 새 역할을 사용했는지 알 수 없다. SDK의 기본 자격 증명 공급자는 정해진 순서대로 자격 증명을 찾고, 앞의 공급자가 자격 증명을 반환하면 탐색을 멈춘다. 이때 실제 AWS 요청이 성공할지까지 검사하지는 않는다. 환경 변수에 남아 있던 키가 만료됐어도 그 키로 먼저 요청을 보낼 수 있다. 이 순서를 Credential Provider Chain이라고 한다.

이 동작만 따로 확인하려고 Node.js용 AWS SDK의 기본 공급자(`@aws-sdk/credential-provider-node` 3.973.5)에 모의 역할 교환 함수를 연결했다. 두 경우 모두 Role ARN과 토큰 파일을 지정하고, 프로필은 비운 상태에서 공급자를 새로 만들어 한 번씩 호출했다.

| 추가로 설정한 값 | 역할 교환 함수 호출 |
|---|---:|
| 환경 변수에 Access Key ID와 Secret Access Key 지정 | 0회 |
| 두 환경 변수 제거 | 1회 |

실제 AWS에 요청하지 않고 SDK가 어느 공급자를 선택하는지만 확인한 결과다. 순서는 SDK와 명시적으로 지정한 설정에 따라 달라진다. [AWS SDK의 IRSA 지원 조건](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts-minimum-sdk.html)

실제 환경에서는 애플리케이션과 같은 자격 증명 공급자로 `GetCallerIdentity`를 호출해 반환된 ARN을 확인한다. 예상과 다른 주체가 나오면 SDK 설정을, `AssumeRoleWithWebIdentity`에서 거절되면 발급자와 신뢰 정책을 확인한다.

예상한 역할을 얻었는데도 `PutObject`가 거절된다면 이제 확인할 건 그 역할로 어느 객체에 쓸 수 있느냐다. 역할을 맡을 수 있는 조건은 신뢰 정책에, 그 역할로 할 수 있는 일은 권한 정책에 있다. 이 단계에선 버킷 정책이나 암호화에 사용하는 KMS 키의 권한도 함께 봐야 한다.
