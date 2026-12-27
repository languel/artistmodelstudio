# Physical computing dependencies

The simulation, component catalog, example projects, compiler inputs and serial adapters derive from the local p5comp project at 41c6610 with working-tree changes including relay support. Studio supplies the editor, boards, document model and physics engine.

- AVR8js 0.21.1, copyright Uri Shaked: MIT. Local notice: `public/physical/licenses/avr8js-MIT.txt`. Upstream: https://github.com/wokwi/avr8js.
- Wokwi Elements 1.9.2, copyright Uri Shaked: MIT. Local notice: `public/physical/licenses/wokwi-elements-MIT.txt`. Upstream: https://github.com/wokwi/wokwi-elements. These are visual components; circuit connectivity and sensor models are implemented in this project.
- p5.webserial 1.1.2, copyright Gottfried Haider: LGPL-2.1-or-later, as declared by its npm package. The unmodified, separately loaded source is `public/physical/libraries/p5.webserial.js` (served under the Studio base path at `physical/libraries/p5.webserial.js`). It can be replaced without rebuilding the host application. License text: `public/physical/licenses/LGPL-2.1.txt`. Upstream: https://github.com/gohai/p5.webserial.
- p5.js 1.11.10: see `public/physical/licenses/p5-LGPL.txt`; vendored as `public/physical/libraries/p5-v1.min.js`. Upstream: https://github.com/processing/p5.js.

The classroom test fixture in `src/physical/tests/fixtures/classroom.hex` links the Arduino AVR core. The sources for classroom.hex, mega-registers.hex, pulse.hex and spi.hex are the matching .ino files in that directory. The SPI test uses Arduino SD 1.3.0 (GPL-3.0), included in the compiler sources archive. The core and bundled libraries retain their respective licenses at https://github.com/arduino/ArduinoCore-avr.

The Uno uploader is adapted from WebFirmata's `src/lib/uploader.js`. The Mega uploader implements the STK500v2 protocol used by the Arduino Mega bootloader.

The StandardFirmata example in `public/physical/examples/StandardFirmata.ino` is from
Firmata/Arduino, under LGPL 2.1 or later. Copyright notices and the licensing
header are retained in that file; LGPL text is in `public/physical/licenses/LGPL-2.1.txt`.
Precompiled Firmata images for simulation are in `public/physical/firmata/firmware`.

- Prettier 3.9.10: MIT. Browser JavaScript/HTML/CSS formatting; notice in `public/physical/licenses/prettier-MIT.txt`.
- @wasm-fmt/clang-format 23.1.1: package declares MIT. Browser C++ formatting; package notice in `public/physical/licenses/clang-format-wrapper-MIT.txt`. Its bundled clang-format derives from LLVM.

## Browser AVR compiler

The compiler runs GPL AVR GCC/binutils WebAssembly tools fetched from pinned
`@horang-corp/avr-gcc-wasm@0.2.0` CDN URLs, with integrity checks. The tools are
not mirrored into this distribution. Static Arduino/core/library/avr-libc inputs
and their provenance are documented in `public/physical/compiler/avr/NOTICE.md`; source
for the packaged core and library archives is provided in `sources.zip`.
The build script for these inputs is `scripts/build-physical-compiler.mjs`.
