# Physical computing in Artist Model Studio

![Ball to servo running in Studio with the circuit on the left, the live graph on the right and both code boards underneath](images/physical-computing.png)

## Build directly on a drawing

Click the **chip** in the main toolbar, then **Add a part** (A). Drag an Uno onto the drawing and release. Select it and open **Code** in the sidebar to edit its sketch and run the simulation. **Connect** links the selected controller to a Studio drawing, p5, HTML or Three.js. See [Arduino circuits and connections](arduino-circuits.md) for a first circuit and a servo wiring exercise.

## Try a feedback loop

1. Choose **Menu → Examples → Physical computing → Mechanisms → Ball to servo · sensor feedback**.
2. Select the Arduino, open **Code** and click ▶. Drag the green ball toward the sensor, then away. Its distance drives the A0 input. The Arduino sketch reads A0, writes a servo angle and prints both numbers. The linkage moves and p5 plots the serial readings.
3. Open **Serial** and switch between **Serial** and **Plot** to compare the messages with the graph. Pause to inspect the assembly. Stop to edit its wiring.
4. Select the Arduino and open **Code** to change the mapping. Run again with **⌘/Ctrl+Enter**. The first compile of changed code downloads the browser compiler. **Verify** compiles without starting the simulation.

For a first electronics lesson, search **Menu → Examples** for **HelloLED**. The Arduino and p5 board each have their own code. Select the one you want to edit before opening **Code**.

## Arduino circuits and connections

Follow the [pin-by-pin wiring and connection guide](arduino-circuits.md) to read a potentiometer, drive a servo, display serial values in p5 and connect a real board over USB.

## Build a circuit

Use **Add a part** to search the catalog. In **Properties**, click **Type** to open the component definition. Open **PComp settings → Inputs** for live controls. Choose **Wire** (W) and click two terminals to connect them. Escape cancels. Right-click Wire for routing options. Breadboards connect rows and rails by terminal position.

The simulation executes compiled AVR instructions for Uno R3, classic Nano (ATmega328P) and Mega 2560. It combines digital pins, analog inputs, UART, selected device models and an educational circuit solver. Of the 87 base catalog entries, 84 have simulation models. The ESP32 DevKit, Nano RP2040 Connect and Franzininho are available for layout only. A model may cover just part of a device's behavior. Sensor levels, current, light and motor models are teaching approximations. Check the real circuit independently before connecting hardware.

### Buses and storage

Try **Communications → I2C · Clock and motion**. In **Inputs**, move the X axis on the MPU6050. The LCD and p5 sketch show acceleration in milligravity units. The Wire bus uses A4/A5 on Uno and Nano, 20/21 on Mega. The DS1307 advances with simulated time. Set AD0 high on the MPU6050 to use address 0x69 alongside the clock at 0x68. The LCD backpack defaults to 0x27 and the SSD1306 OLED uses 0x3c.

Hardware SPI drives RGB565 address windows on the ILI9341 and single-block SD.h transfers to a temporary 8 MiB FAT16 volume. Use pins 11/12/13 for MOSI/MISO/SCK on Uno and Nano, 51/50/52 on Mega. Give each device a separate chip select. EEPROM and SD contents last for one simulation run. The SD model has no access to your computer's files.

The DHT22 responds to a start pulse, the HX711 supplies a raw signed 24-bit sample at fixed gain, and the rotary encoder, dial and IR remote send timed pulses. These models support introductory sketches. They omit device-specific features such as RTC square-wave output, IMU FIFO, TFT touch and SD multi-block commands.

## Connect mechanics and drawings

- Select a servo or motor and choose **Properties → Settings → Attach mechanism**. The Physics toolbar also offers **Mechanisms and sensors** on a circuit. Choose a linkage, then run the sketch. **Free mechanism** adds one without an electrical driver.
- Use **Bodies**, **Joints** and **World settings** to tune a mechanism. Add a proximity, beam, collision or vision sensor and bind it to a circuit input. The simulation passes readings back to the electronics as it advances. Drag moving bodies during playback.
- Draw on a Studio artboard. **Mechanisms and sensors → From a drawing board** converts the marks to bodies or a curve. For a visual servo arm, choose **Attachment → Copy** in the servo properties. The PNG is a snapshot. Adjust its pivot and length there.
- Use **Input links** in PComp settings to drive controls from Studio sources. Telemetry can come from a ForgeRing broadcast or a WebSocket you explicitly connect. The document stores mappings. Live connections must be reopened.

## Write a p5 sketch

**Connect** associates another Studio p5 board with the circuit. A linked sketch can use the same serial API in simulation and over USB. For instance, with the default Arduino sketch printing `led 1` or `led 0` on each line:

```js
function setup() {
  createCanvas(320, 240);
}

function draw() {
  background(30);
  fill(ams.serial.signals.led ? 'gold' : 'grey');
  circle(160, 120, 100);
}

function mousePressed() {
  ams.serial.writeLine('toggle');
}
```

Use `ams.serial.onLine(fn)` for whole lines. The return value unsubscribes the listener. For numeric CSV add a comment such as `// @receive pot angle` so values appear in `ams.serial.signals`. The API also exposes `connected`, `mode`, `write(bytes)` and simulated `sensors`. Serial writes go to the active connection, including real hardware when connected. Review imported sketches before connecting.

On paired examples, **PComp settings** includes **p5 serial library** for p5comp communications code and p5.js version, **Sketch files** for helpers, and **Project assets** for images and other files. JavaScript and CSS helpers load inside the p5 frame. Studio owns the frame document. Custom index.html is retained for export. Use **Firmata** under **Examples → Physical computing → Boards** for paired StandardFirmata and p5 examples.

## Use a physical board

1. Open Studio on localhost or HTTPS in desktop Chrome or Edge. Close other serial monitors for that port. Check that the circuit target matches the board.
2. Verify your sketch. Set **Properties → Arduino → Baud rate** to the rate used by Serial.begin. Choose **Connect → Connect USB…** and select the device to monitor existing firmware.
3. **Upload** replaces the device firmware. It compiles the current source, releases the monitor, programs the board, checks flash readback and reconnects an existing monitor. Uno and current classic Nano use STK500v1 at 115200. Mega uses STK500v2. Old Nano bootloaders at 57600 are unsupported.
4. Check the serial output and the actual board. Stop to release the port.

**Browser · AVR GCC** runs in a worker and uses integrity-checked WebAssembly downloads on first use. Static hosting supports this route. For installed libraries and custom C files, install Arduino CLI, the arduino:avr core and required libraries, run the Studio development server on loopback, and choose **Compiler → Local · Arduino CLI**. This option uses the local development endpoint. Only compile trusted sketches with the local toolchain.

## Save, migrate and replay

Save the Studio scene to retain all boards, their layout, drawings and links. For an existing project choose **Import p5comp or .ino…** or drop a p5comp JSON, a ZIP containing p5comp.json, or a single .ino. A lone sketch starts on an Uno. The import leaves the original file in place. Legacy notes and single-board drawings with marks appear as editable Studio boards beside the slide. Jump to them from **Drawings and notes** in PComp settings. Other legacy reference media and multi-board drawing data are kept in the project for round trips.

**Export** captures the current circuit and mechanism pose as PNG or SVG. It also offers the current .ino, p5comp JSON or a ZIP with the project, circuit diagram, Arduino folder and p5 folder. Project export uses the first linked p5 board. Keep a Studio scene for additional linked boards. The standalone p5 page uses a real device for serial communication. Serve the p5 folder on localhost. Studio sources, the circuit simulation and physics require Studio. Reimport reads p5comp.json, so changes made separately to extracted files need to be copied back into the project.

Use **Circuit takes** to record or replay a lesson, including sketch edits and circuit changes. Exit replay to return to the editable project. Legacy p5comp panel arrangements are replaced by Studio's boards and panels.

## Developer checks

Run `npm run dev -- --host 127.0.0.1 --port 3186`, then in another terminal:

```sh
npm test -- src/physical/tests src/physics
node scripts/check-physical.mjs http://127.0.0.1:3186/ --all
BASE_PATH=/artistmodelstudio/ npm run build
```

Maintainers can regenerate the Arduino input archives with `node scripts/build-physical-compiler.mjs` using the AVR core, toolchain and library versions listed in public/physical/compiler/avr/manifest.json. The script retains the pinned WebAssembly tool URLs and hashes.

The Chrome check uses a disposable profile and the development API. Set CHROME if the executable is elsewhere. The exercise covers the emulator. Physical USB validation requires a connected board. See [dependency and compiler notices](../public/physical/THIRD-PARTY-NOTICES.md).
