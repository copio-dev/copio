# Third-Party Software Notices and Licences

Copio (`@copio/sdk`) vendors or incorporates third-party open-source software libraries.
This document lists each third-party component, its vendored version and audit status, its copyright notice, and the applicable license text.

---

## Vendored Dependency Audit Manifest

*Reviewed on every release (`scripts/release.mjs`). `npm audit` does not inspect vendored browser assets in `js/lib/`, so this table tracks exact versions, shipped scope, and CVE audit status.*

| Library | File(s) in `js/lib/` | Version | Shipped in `@copio/sdk`? | Scope | Last Audited | CVE / Security Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Cropper.js** | `cropper.js` | `1.3.2` | Lazy asset (`dist/js/lib/`) | Optional legacy cropper helper | 2026-12-24 | No known CVEs; loaded only if explicitly invoked via `loadCropper()` |
| **Exifr** | `exifr.js` | `7.x` (lite) | Bundled / lazy asset | EXIF orientation parsing | 2026-12-24 | No known CVEs; pure-JS parser |
| **JSZip** | `jszip.min.js` | `3.10.1` | Lazy asset (`dist/js/lib/`) | Optional ZIP export (`zip`) | 2026-12-24 | Patched against CVE-2021-23413 (prototype pollution fixed in 3.7.0) |
| **Lit** | `lit-core.min.js` | `3.3.1` | Demo/PWA only (not in SDK core) | Standalone PWA dialogs | 2026-12-24 | No known CVEs |
| **PDFKit** | `pdfkit.js` | `0.15.x` (browser bundle) | Lazy asset (`dist/js/lib/`) | Optional PDF export (`pdf`) | 2026-12-24 | Client-side PDF generation only (no PDF parsing) |
| **PDF.js** | `pdf.min.mjs`, `pdf.worker.min.mjs` | `4.10.38` | Lazy asset (`dist/js/lib/`) | Optional PDF import (`pdf-import`) | 2026-12-24 | Upgraded from `4.1.392` -> `4.10.38` (fixes **CVE-2024-4367**); `isEvalSupported: false` enforced in `js/utils/pdf-utils.js` |
| **PeerJS** | `peerjs.min.js` | `1.5.5` | Lazy asset (`dist/js/lib/`) | Optional WebRTC handoff / sync | 2026-12-24 | No known CVEs; media/payloads are E2EE (ECDH P-256 + AES-256-GCM) |
| **QRCode.js** | `qrcode.js` | `1.4.4` (kazuhikoarase) | Lazy asset (`dist/js/lib/`) | Optional QR rendering (`<copio-handoff>`) | 2026-12-24 | No known CVEs; pure-JS SVG/canvas encoder |
| **Shoelace** | `shoelace.js` | `2.20.1` | Demo/PWA only (not in SDK core) | Standalone PWA UI components | 2026-12-24 | No known CVEs |
| **Tesseract.js & Core** | `tesseract.min.js`, `tesseract-worker.min.js`, `tesseract-core/` | `7.0.0` | Lazy asset (`dist/js/lib/`) | Optional OCR (`ocr`) | 2026-12-24 | Runs in isolated Web Worker; OCR text output rendered via `textContent` |
| **TinyBase** | `tinybase.6.5.2.js`, `tinybase-persister-indexed-db.js` | `6.5.2` | Optional storage adapter | Optional IndexedDB persistence | 2026-12-24 | No known CVEs |
| **Scanic & ONNX Runtime Web** | `scanic-detector.js`, `scanic-mlDetector.js`, `scanic-ort.wasm.min.js`, `scanic-ml/` | `1.7.1` / ORT `1.27.0` | Lazy asset (`dist/js/lib/`) | Optional WASM/ML edge detection | 2026-12-24 | Runs in Web Worker / WASM sandbox |

---

## Table of Components

1. [Cropper.js](#1-cropperjs) — MIT
2. [Exifr](#2-exifr) — MIT
3. [JSZip](#3-jszip) — MIT
4. [Lit](#4-lit) — BSD-3-Clause
5. [PDFKit](#5-pdfkit) — MIT
6. [PDF.js](#6-pdfjs) — Apache-2.0
7. [PeerJS](#7-peerjs) — MIT
8. [QRCode.js](#8-qrcodejs) — MIT
9. [Shoelace](#9-shoelace) — MIT / BSD-3-Clause
10. [Tesseract.js & Tesseract Core (WASM)](#10-tesseractjs--tesseract-core-wasm) — Apache-2.0
11. [TinyBase](#11-tinybase) — MIT
12. [Scanic](#12-scanic) — MIT

---

### 1. Cropper.js

- **Project:** Cropper.js
- **Homepage:** https://github.com/fengyuanchen/cropperjs
- **Copyright:** Copyright (c) 2015-2018 Chen Fengyuan
- **License:** MIT

```text
The MIT License (MIT)

Copyright (c) 2015-2018 Chen Fengyuan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 2. Exifr

- **Project:** exifr
- **Homepage:** https://github.com/MikeKovarik/exifr
- **Copyright:** Copyright (c) 2019 Mike Kovařík
- **License:** MIT

```text
MIT License

Copyright (c) 2019 Mike Kovařík

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 3. JSZip

- **Project:** JSZip
- **Homepage:** https://github.com/Stuk/jszip
- **Copyright:** Copyright (c) 2009-2016 Stuart Knightley, David Duponchel, Franz Buchinger, António Afonso
- **License:** MIT

```text
The MIT License (MIT)

Copyright (c) 2009-2016 Stuart Knightley, David Duponchel, Franz Buchinger, António Afonso

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 4. Lit

- **Project:** Lit (lit-html, @lit/reactive-element, lit-element)
- **Homepage:** https://lit.dev
- **Copyright:** Copyright 2017 Google LLC
- **License:** BSD-3-Clause

```text
Copyright 2017 Google LLC
SPDX-License-Identifier: BSD-3-Clause

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

---

### 5. PDFKit

- **Project:** PDFKit
- **Homepage:** https://pdfkit.org
- **Copyright:** Copyright (c) 2010 Devon Govett
- **License:** MIT

```text
The MIT License (MIT)

Copyright (c) 2010 Devon Govett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 6. PDF.js

- **Project:** PDF.js
- **Homepage:** https://github.com/mozilla/pdf.js
- **Copyright:** Copyright 2012 Mozilla Foundation
- **License:** Apache-2.0

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   Copyright 2012 Mozilla Foundation

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

---

### 7. PeerJS

- **Project:** PeerJS
- **Homepage:** https://peerjs.com
- **Copyright:** Copyright (c) 2013-2023 Michelle Bu, Spencer Tipping, and PeerJS contributors
- **License:** MIT

```text
The MIT License (MIT)

Copyright (c) 2013-2023 Michelle Bu, Spencer Tipping, and PeerJS contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 8. QRCode.js

- **Project:** QRCode.js
- **Homepage:** https://github.com/davidshimjs/qrcodejs
- **Copyright:** Copyright (c) 2012 davidshimjs
- **License:** MIT

```text
The MIT License (MIT)

Copyright (c) 2012 davidshimjs

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 9. Shoelace

- **Project:** Shoelace
- **Homepage:** https://shoelace.style
- **Copyright:** Copyright (c) 2020-2024 A Beautiful Site, LLC
- **License:** MIT / BSD-3-Clause

```text
The MIT License (MIT)

Copyright (c) 2020-2024 A Beautiful Site, LLC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 10. Tesseract.js & Tesseract Core (WASM)

- **Project:** Tesseract.js and Tesseract.js-core
- **Homepage:** https://github.com/naptha/tesseract.js
- **Copyright:** Copyright (c) 2016 Jerome Wu, Tesseract.js contributors; Copyright 2018 Google Inc. (Tesseract OCR Engine)
- **License:** Apache-2.0

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   Copyright (c) 2016 Jerome Wu and Tesseract.js contributors
   Copyright 2018 Google Inc.

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

---

### 11. TinyBase

- **Project:** TinyBase
- **Homepage:** https://tinybase.org
- **Copyright:** Copyright (c) 2021-2024 Alastair Dawson
- **License:** MIT

```text
MIT License

Copyright (c) 2021-2024 Alastair Dawson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### 12. Scanic

- **Project:** Scanic (`scanic@1.7.1`)
- **Homepage:** https://github.com/marquaye/scanic
- **Copyright:** Copyright (c) 2025 marquaye
- **License:** MIT

```text
MIT License

Copyright (c) 2025 marquaye

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
