# AllergenOps — Third-party notices

**Scope:** production runtime dependency closure for the V1 browser application  
**Lockfile:** `pnpm-lock.yaml` (lockfile format 9)  
**Resolved versions reviewed:** React 19.3.1, React DOM 19.3.1, scheduler 0.28.0, Zod 4.6.7  
**Result:** all identified production runtime packages declare the MIT License.

This file is intended to accompany every distributed build. It records the licence texts applicable to the runtime dependency closure, not every package installed in the development toolchain. Development and test dependencies are not shipped as runtime libraries in the normal Vite production build; their separate metadata inventory remains in `docs/THIRD_PARTY_LICENSE_AUDIT.md`.

## Runtime dependency inventory

| Package | Resolved version | Role | Licence | Copyright / attribution |
|---|---:|---|---|---|
| react | 19.3.1 | UI runtime | MIT | Meta Platforms, Inc. and affiliates |
| react-dom | 19.3.1 | DOM renderer | MIT | Meta Platforms, Inc. and affiliates |
| scheduler | 0.28.0 | React scheduling runtime; transitive dependency of react-dom | MIT | Meta Platforms, Inc. and affiliates |
| zod | 4.6.7 | Runtime schema validation | MIT | Colin McDonnell (2025) |

The production dependency closure was derived from the root `dependencies` in `package.json` and the corresponding resolved entries in `pnpm-lock.yaml`. React DOM resolves React and scheduler; Zod has no runtime dependencies in the recorded lockfile. Build, test, type and lint tooling is not part of this runtime closure.

## MIT licence — Meta Platforms, Inc. and affiliates

Applies to `react@19.3.1`, `react-dom@19.3.1` and `scheduler@0.28.0`.

Source: https://github.com/facebook/react/blob/main/LICENSE

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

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

## MIT licence — Colin McDonnell

Applies to `zod@4.6.7`.

Source: https://github.com/colinhacks/zod/blob/main/LICENSE

```text
MIT License

Copyright (c) 2025 Colin McDonnell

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

## Distribution instructions

- Include this file in the root of every source or binary distribution.
- Do not remove or rewrite third-party copyright notices.
- Re-run the runtime dependency closure audit whenever `dependencies`, the lockfile, bundling configuration or generated production assets change.
- Reconcile this document against the exact release build and package contents before publishing.
- This notice does not replace the separate review of development dependencies, historical MIT grants, source contributions, trademarks, regulatory claims or other third-party assets.

**Audit limitation:** package metadata and the committed lockfile were reviewed for the versions listed above. This is not a legal opinion, does not prove the contents of every published package archive, and does not replace a final release-archive scan.
