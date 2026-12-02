# 배포 전 라이선스 검토 (2026-12-02)
- HEIC 전용 엔진 heic2any 및 heic-to를 모두 제거했다. 브라우저 자체 지원 시에만 HEIC 변환을 허용한다.
- PDF-lib MIT, PDF.js Apache-2.0, RHWP MIT, QPDF WASM Apache-2.0, Tesseract.js/core Apache-2.0, tessdata_fast 4.1.0 Apache-2.0, JSZip 3.10.1 MIT 선택. 기본 라이선스 및 제3자 고지 보존.
- PDF.js의 CMap/표준 글꼴 라이선스, RHWP 배포본 notices, QPDF upstream 및 JPEG-turbo/IJG/zlib 고지, OCR core upstream submodule 고지, npm 설치 의존성 라이선스를 확인하고 배포 파일에 포함하도록 검사한다.
- QPDF wrapper upstream 참고 커밋 910d49b88afd775571e370da290da40d12495cf8의 build.sh, .gitmodules, Dockerfile을 검토했다. 실제 GitHub Actions에서 npm view qpdf-wasm-esm-embedded@1.1.1 gitHead 결과가 이 커밋과 일치함을 확인했다. 1.1.1 package.json이 있는 aec848860d54a7a85a6cd3be77c8a90d13a1afde도 동일 build.sh, Dockerfile 및 세 submodule 커밋을 참조한다. 바이너리 재현성 자체는 검증하지 않았다.
- JSZip 3.10.1의 upstream lockfile 기준 원문 고지를 vendor/JSZip-notices에 저장했다. npm 설치 의존성 목록은 사전 컴파일된 bundle 내부 버전과 동일하다는 증거가 아니다. 정확한 번들 의존성 및 Rust/WASM 내부 개별 고지의 완전성은 최종 확인 필요.
- 고지 검사 통과는 법률 자문 또는 특허 비침해 인증이 아니다. 기관 공개 권한 및 개인정보/보안 검토는 별도. PAGES_APPROVED와 LICENSE_REVIEW_APPROVED 두 승인 변수가 모두 true인 경우에만 공개 배포한다.

- HEIC 제거 후 Actions run 46843639059에서 16개 컴파일 구성요소, 26개 npm 구성요소 고지 수집, PDF 글꼴·RHWP notices 존재, JSZip 공식 npm 파일 바이트 일치, HEIC 엔진 배제, 파일 구조 검사를 모두 통과했다. 실제 기능·개인정보·기관 승인 및 법률 자문을 대신하지 않는다.
