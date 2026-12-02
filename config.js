// 관리자: 기관 승인 OAuth 웹 애플리케이션 클라이언트 ID만 입력합니다. 비밀 키는 넣지 않습니다.
window.DOC_TOOLS_CONFIG = {
  googleClientId: '',
  // 기관에서 검토한 라이브러리를 같은 웹사이트에 배포한 후 경로를 지정하세요.
  pdfLib: './vendor/pdf-lib.min.js',
  pdfJs: './vendor/pdfjs/pdf.mjs',
  pdfWorker: './vendor/pdfjs/pdf.worker.mjs',
  qpdf: './vendor/qpdf/qpdf.js',
  qpdfWasm: './vendor/qpdf/qpdf.wasm',
  rhwp: './vendor/rhwp/rhwp.js',
  rhwpWasm: './vendor/rhwp/rhwp_bg.wasm',
  heic: './vendor/heic-to/heic-to.mjs',
  tesseract: './vendor/tesseract/tesseract.min.js',
  ocrWorker: './vendor/tesseract/worker.min.js',
  ocrCore: './vendor/tesseract-core/',
  ocrLang: './vendor/tessdata/'
};
