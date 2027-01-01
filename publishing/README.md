# adriner.log 발행

- 블로그 원문은 journal/content/posts/<slug>/index.md에 둔다. 소개는 source/about/index.md를 사용한다. journal/content/about은 빌드 시 다시 만들어진다.
- 제목과 날짜(시간대 포함), summary를 입력한다. cover에는 /art/<slug>.svg를 쓰고 파일은 journal/static/art에 둔다. 연재일 때만 collection과 part를 넣는다. collection은 journal/content/series/<collection>/index.md의 폴더명과 같아야 한다. 기존 번호형 표지는 cover를 생략할 수 있다.
- 외부에 공개할 글만 커밋한다. 초안은 로컬에 둔다. GitHub에 올린 파일과 static 아래 파일은 draft와 무관하게 공개될 수 있다.
- pnpm install --frozen-lockfile 후 Hugo 0.174.0과 pnpm build를 사용한다. HUGO_BIN으로 실행 파일을 지정할 수 있다. pnpm verify로 생성물을 다시 검증하고 pnpm preview로 127.0.0.1:4222에서 확인한다.
- 공유 이미지 제목이 너무 길면 sharetitle을 별도로 지정한다. OG 파일과 llms.txt는 빌드 결과물이다. 폰트는 페이지에 실제 쓰인 문자를 모아 다시 생성한다.
- 시리즈는 본문 목차에서 열 수 있다. 날짜순 홈 목록과 연재 순서는 서로 독립적이다.
- Vercel Web Analytics의 Referrers에서 내보낸 CSV를 python3 publishing/referrals.py <파일>로 집계한다. AI 서비스의 호스트명이 남은 경우만 구분할 수 있다. 직접 방문으로 기록되거나 출처가 숨겨진 방문은 추정하지 않는다.
- 실제 성능은 Vercel Speed Insights에서 확인한다. 로컬 preview 서버는 Vercel 요청을 전송하지 않고 body의 data-lcp, data-cls, data-inp에 실험값만 표시한다. 상호작용 전에는 INP가 없다.

## 글 형식

카테고리는 주제에 맞춰 고른다. 기술 글과 에세이는 기존 형식 그대로 쓴다. 짧은 기록이나 발표 후기는 Markdown 상단에 선택 항목인 `record`를 추가하면 목록과 본문의 날짜 옆에 표시된다.

- `record: 개발 노트`는 재현 조건과 확인한 사실만 있으면 짧게 끝내도 된다. 보통 2~5분 정도면 충분하다.
- `record: 실험 기록`에는 무엇을 바꿔 측정했고, 결과를 어디까지 해석할 수 있는지 적는다.
- `record: 후속 글`에 `followup: offline-unlock`처럼 원글의 폴더명을 지정하면 본문 끝에 원글 제목이 연결된다. 실제로 이어지는 글에만 쓴다.
- `record: 발표 후기`에는 발표에서 미처 못 했던 얘기나 질문을 받고 달라진 생각을 남긴다.

`record`가 있는 글은 `cover`를 생략하면 목록과 본문에서 이미지를 생략한다. 공유 카드에는 기본 일러스트를 사용한다.
