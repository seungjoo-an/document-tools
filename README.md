# 통합 문서 도구 · 중앙 관리용 소스

기존 v0.3 관리자 자동준비 소스 + 다중 구역 부분 업데이트를 포함합니다. 기존 화면과 문서 기능은 유지하며 HEIC는 브라우저 자체 지원 시에만 변환합니다. 기존 PC 폴더는 삭제하거나 재설치할 필요가 없습니다. 이 저장소는 직원용 프로그램이 아닌 관리자용 소스 저장소입니다.

## 최초 1회 (기관 승인 필요)
1. 기관에서 승인한 GitHub 저장소를 생성하고 이 폴더의 내용만 등록합니다. 실제 HWP/PDF/DOCX 파일, 직원 자료, OAuth 비밀키, PC의 node_modules와 .tools 폴더를 올리지 않습니다.
2. 기존 PC에 자동 준비 중 만들어진 package-lock.json이 있다면 해당 파일만 소스 저장소에 추가하는 것을 권장합니다. 클라우드 빌드에서 npm ci를 사용하며, 없으면 기존 setup.mjs의 npm install 경로가 실행됩니다. 개발 PC에서는 엔진을 다시 설치하지 않습니다.
3. Actions 탭에서 빌드가 성공하는지 확인합니다. 이때 실제 파일 기능 검증은 수행되지 않습니다. 공개 배포는 기본적으로 비활성화 상태입니다.
4. 무료 GitHub Pages는 일반적으로 공개 사이트입니다. 기관에서 소스와 사이트의 공개를 승인한 경우에만 Settings > Pages > Source > GitHub Actions를 선택합니다. Settings > Secrets and variables > Actions > Variables에 `PAGES_APPROVED`와 `LICENSE_REVIEW_APPROVED` 값을 각각 `true`로 등록하고 Actions > Document tools - build and approved deployment > Run workflow를 실행합니다. 비공개 접근 통제가 필요하면 승인된 별도 정적 HTTPS 호스팅을 이용해야 합니다.
5. 배포 결과의 URL을 확인하고, 실제 개인정보가 없는 문서로 각 기능과 한글 서식 및 보안 동작을 검증합니다. 기존 Google OAuth 앱을 사용한다면 Google Cloud에서 승인된 JavaScript 출처를 새 사이트 origin으로 등록하고 저장소 변수 `GOOGLE_CLIENT_ID`에 웹 클라이언트 ID만 설정합니다. 비밀번호나 비밀키는 입력하지 않습니다. 기관 승인 계정으로 Google Docs 변환을 시험합니다. OAuth 설정 전에는 Google 저장을 사용할 수 없습니다.
6. 기능·보안 검증 후에만 직원에게 URL을 공유합니다.

## 수정과 복원
- `index.html`: 화면 구조, `style.css`: 디자인, `app.js`: 일반 기능, `hwpx.js`: 한글 변환, `config.js`: 엔진 설정.
- 수정은 GitHub에서 별도 브랜치에 진행하고 검토 후 main에 병합합니다. main 변경 시 클라우드에서 빌드하고, PAGES_APPROVED와 LICENSE_REVIEW_APPROVED가 모두 true인 경우에만 배포합니다. 동일 URL 유지. 빌드 실패 시 새 버전은 게시되지 않습니다.
- 잘못된 수정은 GitHub에서 해당 커밋을 Revert한 뒤 main에 반영합니다. 새 빌드가 성공하면 이전 코드가 같은 URL에 다시 배포됩니다. 엔진 파일은 CI에서 다시 준비되지만 직원 또는 관리자 PC에서 설치를 반복하지 않습니다.
- 공개 배포를 중지할 때는 Pages 설정에서 사이트를 비활성화합니다. 변수만 false로 바꾸는 것은 신규 배포를 중단할 뿐 기존 사이트를 내리지 않습니다.

## 라이선스 검토
HEIC 전용 엔진을 제외하고 브라우저 자체 지원만 이용합니다. 제3자 고지 수집을 적용했습니다. LICENSE-REVIEW.md 참조. 배포는 PAGES_APPROVED와 LICENSE_REVIEW_APPROVED가 모두 true인 경우에만 가능하며, 고지 검사 성공 자체는 법적 승인이 아닙니다.

## 검증 상태 / 제한
- 이 패키지는 기존 코드의 중앙 관리 설정만 추가한 것입니다. 한글→Google Docs 원본 서식 보존을 해결한 완성판이 아닙니다. 다중 구역 처리 수정은 포함하되, 머리말·그림 등 미지원 요소가 있으면 중단할 수 있습니다.
- GitHub Actions에서 엔진 파일과 라이선스 고지 검사를 통과했습니다. OAuth, 실제 문서 처리, 개인정보 안전성은 별도 검증이 필요합니다. 기존 PDF 편집은 원문이 남는 시각적 덮어쓰기이며 개인정보 영구 삭제 용도로 쓰지 마십시오.
- 기존 코드 및 엔진의 라이선스·보안 검토가 필요합니다. JSZip 라이선스는 vendor에 포함되어 있고 다른 엔진의 라이선스는 기존 prepare-vendor.mjs에서 복사합니다.
- GitHub Pages 및 Actions는 계정/조직의 플랜·정책에 따라 이용 조건이 다릅니다. 외부 사이트 공개 불허 시 중앙 관리 저장소와 호스팅을 분리해야 합니다.

공식 안내: https://docs.github.com/ko/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 배포 기록
- 2026-12-02: 공개 배포 승인 변수 설정 후 시험 배포 실행. 실제 업무자료 사용 전 기능 및 보안 검증 필요.
