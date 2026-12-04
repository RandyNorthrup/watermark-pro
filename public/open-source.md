# Lumafoil open-source notices

Lumafoil's application source is available under MIT at
https://github.com/RandyNorthrup/watermark-pro.

The build's complete bundled dependency license inventory is available at
[/third-party-licenses.md](/third-party-licenses.md). Libraries retain their own
copyright and license terms; the application's MIT license does not replace them.

## Mediabunny source offer

The video tools include Mediabunny **1.55.6**, licensed under the
Mozilla Public License 2.0, with Lumafoil's native AAC clock and presentation-span
correction. Negative native input timestamps are shifted forward, and decoded
PCM uses codec-derived spans to retain packet presentation gaps. The library's
corresponding modified TypeScript implementation, matching emitted implementation/
declarations/maps, every transitive shared preferred module, original build
configuration, README, package metadata and license are provided without charge in
[mediabunny-1.55.6-source.zip](/open-source/mediabunny-1.55.6-source.zip).
The archive includes `LUMAFOIL-PATCH.mjs` and the versioned offline source seed,
documenting exact original/legacy/corrected artifact hashes, registry gitHead,
compiler provenance and guarded installation. Matching emitted implementation,
declaration and map bytes are embedded in that seed and can be reconstructed at
their recorded installed paths. The archive itself contains preferred source,
without generated `dist` directories. The earlier archive omitted the
upstream shared modules; this offer corrects that omission. Native proof is
limited to the named LC fixtures; it does not certify every AAC profile, priming
variant or container clock.

The upstream project is https://github.com/Vanilagy/mediabunny. The included MPL
license and source notices remain applicable to that library. Bundling it does
not change the license of users' photos, videos, documents or watermarks.

## HEIC decoder (libheif)

Browsers without their own HEIC decoder (every major one except Safari) open
HEIC/HEIF photos with libheif **1.23.5** and the libde265 **1.0.15** HEVC
decoder, compiled to WebAssembly by libheif-js **1.23.5**. Both libraries are
licensed under the GNU Lesser General Public License 3.0; the full license
text, as shipped with the package, is
[libheif-js-1.23.5-LICENSE.txt](/open-source/libheif-js-1.23.5-LICENSE.txt).
They run unmodified, loaded only when such a photo is opened, from their own
files (`libheif-*.wasm` and its loader), which can be replaced with any
compatible build. Corresponding source for these exact versions:
https://github.com/strukturag/libheif (v1.23.5),
https://github.com/strukturag/libde265 (v1.0.15) and the build scripts at
https://github.com/catdad-experiments/libheif-js (v1.23.5). Using them does not
change the license of users' photos or of Lumafoil's own code.

## Creative assets

Bundled font provenance and notice paths are listed in the
[font manifest](/fonts/manifest.json). Sticker provenance is in the
[sticker manifest](/stickers/manifest.json), with the
[Fluent MIT notice](/stickers/LICENSE.txt). The brand kit
retains its Inter and UI-kit notices. Exports containing licensed artwork retain
the required notices as documented in Lumafoil's asset licensing guidance.
