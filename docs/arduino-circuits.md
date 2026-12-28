# Arduino circuits and connections

## Start on a drawing

1. On a drawing, click the **chip** in the main toolbar to show PComp. Its three tools are **Add a part**, **Wire** and **Settings**. Hover over a glyph to see its name.
2. Choose **Add a part** (A), search for **Uno**, then drag the Uno onto the drawing and release. Use the main **Select** and **Hand** tools just as you would with a line or plane. Drag a corner to scale a part or hover just outside a corner to rotate it.
3. Select the Uno and open **Code** in the sidebar. The Board tab edits that Arduino’s sketch. Click ▶ to simulate it, then **Serial** to see the default sketch print **led 1** and **led 0**. No USB device or p5 sketch is required.
4. The monitor opens separately. **Serial** shows messages and lets you send a line back. **Plot** graphs numeric readings. **Build** shows compiler output, including errors from **Verify**.
5. Select a component and open **Properties**. Click **Element → Type** for its definition and terminals. Use **Name** to change its canvas label. On an Arduino, the **Arduino** section also has baud rate, Code, Connect and Serial controls.

To try a finished project, open **Menu → Examples → Physical computing → Getting started → HelloLED**. You can also search Examples for **HelloLED**.

## Use one circuit in several boards

With the Uno running, choose **Connect → New linked drawing**. A stroke grows and shrinks with the LED. Open the drawing’s Studio code to see how it reads the signal. For a circuit on Main, the expression is `source('pcomp_main').signal('led')`. **Connect → Copy Studio signal** gives you the expression for your circuit. Enable **Follow sources** on an existing drawing to redraw when the value changes. For a line like `512,90`, use `ch0` and `ch1`.

**Connect** can also create p5, HTML and Three.js examples. The p5 comms templates include editable Web Serial and p5.webserial code. Choose an existing p5, HTML or Three.js board by name to link it without changing its code. Choose it again to unlink it. Linked boards share the circuit’s port and can read `ams.serial.signals.led` or listen with `ams.serial.onLine(fn)`.

Save the Studio scene to keep the boards, their sketches and their connections together.

## Wire a potentiometer to a servo

Open **Menu → Examples → Physical computing → Motors → Servo · potentiometer position** to see the working circuit. To build it yourself, start with an Uno and use **Add a part** twice to place a potentiometer and a positional servo.

Stop the simulation. Choose **Wire** (W), click the first terminal and then its destination. Repeat for each row below. **Escape** cancels an unfinished wire. To deselect a finished wire, press Escape or click empty space. Right-click **Wire** for routing and cleanup options.

| Uno terminal | Simulated component terminal | Purpose |
| --- | --- | --- |
| 5V | Potentiometer VCC | Supply |
| GND | Potentiometer GND | Reference |
| A0 | Potentiometer SIG | Read the knob |
| 9 | Servo PWM | Send the angle command |
| 5V | Servo V+ | Simulated supply |
| GND | Servo GND | Shared reference |

This is a simulation wiring exercise. For a physical servo, check its power requirements and the board's limits before connecting anything. The simulated supply does not model the motor's startup current.

## Run the Arduino sketch

Select the Uno, open **Code** in the sidebar and replace the blink sketch with this code. The prepared example already contains the sketch.

```cpp
#include <Servo.h>
Servo arm;

void setup() {
  Serial.begin(9600);
  arm.attach(9);
}

void loop() {
  int pot = analogRead(A0);
  int angle = map(pot, 0, 1023, 0, 180);
  arm.write(angle);
  Serial.print(pot);
  Serial.print(',');
  Serial.println(angle);
  delay(20);
}
```

Click **Verify** to compile, then ▶ to run. Move the knob in **PComp settings → Inputs**. Look in **Serial** for a pair such as **512,90**. The first number is the A0 reading and the second is the angle in degrees. **Plot** shows both over time.

## Connect a p5 board

Choose **Connect → New linked p5 board** or select an existing p5 board. Open **Connect** from the selected Arduino’s Properties or Code panel. Put this code in the linked p5 editor. The first line names the two incoming columns in order.

```js
// @receive pot angle
function setup() {
  createCanvas(320, 180);
}

function draw() {
  background(30);
  fill(255);
  textSize(22);
  const { pot, angle } = ams.serial.signals;
  text(angle == null ? 'Waiting for serial' : 'A0 ' + pot + '   ' + angle + '°', 20, 90);
}
```

Use **ams.serial.onLine(fn)** to handle complete lines yourself. To send a line back, use **ams.serial.writeLine('toggle')** with a sketch that reads incoming commands. The servo example only sends data.

## Connect and upload over USB

1. Open Studio on localhost or HTTPS in desktop Chrome or Edge. Close other monitors using the port. Choose a matching circuit target for Uno R3, classic Nano or Mega 2560.
2. Review the code. Set **Properties → Arduino → Baud rate** to the value in **Serial.begin**. This sketch uses 9600.
3. Choose **Connect → Connect USB…** and select the port. This connects to the firmware already on the board. **Verify** compiles without writing to it.
4. In **Code**, click **Upload** only when you want to replace the board's firmware. Studio compiles the sketch, releases the monitor, writes and verifies the firmware, then reconnects. Click **Stop** to release the port.

## Check a connection

- **No serial data** — Check that the circuit is running or USB is connected. Confirm the baud rate and use Serial.println to finish each line.
- **Numbers arrive but p5 stays blank** — Check the linked board and the order of names in the @receive comment.
- **The servo stays still** — Check SIG on A0, PWM on 9, both grounds and both supply connections. Move the knob and watch the first serial column.
- **An I2C device does not respond** — Check SDA and SCL. Use A4 and A5 on Uno or classic Nano, and 20 and 21 on Mega. Each device needs a distinct address. Try **Communications → I2C · Clock and motion**.
- **A mechanism does not move** — Start with **Mechanisms → Ball to servo · sensor feedback**. Drag the green ball toward the sensor. Compare the A0 reading, servo angle and physical linkage.
