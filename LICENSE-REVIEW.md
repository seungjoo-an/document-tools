# 배포 전 라이선스 검토 (2026-12-02)
- HEIC 전용 엔진 heic2any 및 heic-to를 모두 제거했다. 브라우저 자체 지원 시에만 HEIC 변환을 허용한다.
- PDF-lib MIT, PDF.js Apache-2.0, RHWP MIT, QPDF WASM Apache-2.0, Tesseract.js/core Apache-2.0, tessdata_fast 4.1.0 Apache-2.0, JSZip 3.10.1 MIT 선택. 기본 라이선스 및 제3자 고지 보존.
- PDF.js의 CMap/표준 글꼴 라이선스, RHWP 배포본 notices, QPDF upstream 및 JPEG-turbo/IJG/zlib 고지, OCR core upstream submodule 고지, npm 설치 의존성 라이선스를 확인하고 배포 파일에 포함하도록 검사한다.
- QPDF wrapper upstream 참고 커밋 910d49b88afd775571e370da290da40d12495cf8의 build.sh, .gitmodules, Dockerfile을 검토했다. 해당 커밋의 package.json은 1.0.0으로 표시되어 실제 npm 1.1.1 바이너리의 정확한 대응 버전은 추가 확인 필요하다.
- npm 설치 의존성 목록은 사전 컴파일된 bundle 내부 버전과 동일하다는 증거가 아니다. 정확한 번들 의존성 및 Rust/WASM 내부 개별 고지의 완전성은 최종 확인 필요.
- 고지 검사 통과는 법률 자문 또는 특허 비침해 인증이 아니다. 기관 공개 권한 및 개인정보/보안 검토는 별도. PAGES_APPROVED와 LICENSE_REVIEW_APPROVED 두 승인 변수가 모두 true인 경우에만 공개 배포한다.
