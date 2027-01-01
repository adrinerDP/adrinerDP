# adriner.log 발행

- 블로그 원문은 journal/content/posts/<slug>/index.md에 둔다. 소개는 source/about/index.md를 사용한다. journal/content/about은 빌드 시 다시 만들어진다.
- 제목과 날짜(시간대 포함), summary를 입력한다. cover에는 /art/<slug>.svg를 쓰고 파일은 journal/static/art에 둔다. 연재일 때만 collection과 part를 넣는다. collection은 journal/content/series/<collection>/index.md의 폴더명과 같아야 한다. 기존 번호형 표지는 cover를 생략할 수 있다.
- 외부에 공개할 글만 커밋한다. 초안은 로컬에 둔다. GitHub에 올린 파일과 static 아래 파일은 draft와 무관하게 공개될 수 있다.
- pnpm install --frozen-lockfile 후 Hugo 0.174.0과 pnpm build를 사용한다. HUGO_BIN으로 실행 파일을 지정할 수 있다. pnpm verify로 생성물을 다시 검증하고 pnpm preview로 127.0.0.1:4222에서 확인한다.
- 공유 이미지 제목이 너무 길면 sharetitle을 별도로 지정한다. OG 파일과 llms.txt는 빌드 결과물이다. 폰트는 페이지에 실제 쓰인 문자를 모아 다시 생성한다.
- 시리즈는 본문 목차에서 열 수 있다. 날짜순 홈 목록과 연재 순서는 서로 독립적이다.
- Vercel Web Analytics의 Referrers에서 내보낸 CSV를 python3 publishing/referrals.py <파일>로 집계한다. AI 서비스의 호스트명이 남은 경우만 구분할 수 있다. 직접 방문으로 기록되거나 출처가 숨겨진 방문은 추정하지 않는다.
- 실제 성능은 Vercel Speed Insights에서 확인한다. 로컬 preview 서버는 Vercel 요청을 전송하지 않고 body의 data-lcp, data-cls, data-inp에 실험값만 표시한다. 상호작용 전에는 INP가 없다.
