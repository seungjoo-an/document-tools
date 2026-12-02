# 공개 배포 전 라이선스 검토
- heic2any 0.0.4 제거, heic-to 1.6.7의 CSP용 ESM을 독립 모듈로 시험 도입. 기능 테스트 전이며 HEVC 특허, 정확한 대응 소스 및 재빌드 환경은 추가 확인 대상. upstream README의 1.23.6 본문과 1.23.7 표기 불일치도 검토 필요.
- OCR core v5.1.1의 upstream git submodule 커밋별 고지 파일 수집. libtiff 정확한 커밋의 COPYRIGHT는 빌드 시 원본에서 수집하며 실패하면 빌드 중단.
- 주요 패키지 고지 누락 시 빌드 중단. PDF.js CMap/글꼴, RHWP 제3자 notices, JSZip 의존성, QPDF 및 OCR의 추가 컴파일 구성요소는 최종 실물 검토 필요.
- 공개 배포에는 PAGES_APPROVED 및 LICENSE_REVIEW_APPROVED가 모두 true여야 함. 두 변수는 기관 및 라이선스 검토 후에만 설정. 고지 파일 검사 통과는 법적 준수 확정이 아님.
- 소스코드 공개 및 제3자 라이선스 외 기관의 권리, 개인정보·보안 검토는 별도.
