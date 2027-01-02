// Each project gets a standalone, editable .ino. CSV columns match @receive
// on the linked p5 board in the same order.
const rangeFinder = `// D7 sends the trigger. D8 times the echo.
int distanceCm() {
  digitalWrite(7, LOW);
  delayMicroseconds(3);
  digitalWrite(7, HIGH);
  delayMicroseconds(12);
  digitalWrite(7, LOW);
  unsigned long echo = pulseIn(8, HIGH, 26000UL);
  if (echo == 0) return -1;
  return (echo + 29) / 58;  // round the round-trip time to cm
}`;

const pixels = `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel ring(10, 6, NEO_GRB + NEO_KHZ800);`;
const arm = `#include <Servo.h>
Servo arm;`;
const bridge = `// Simulated dual H-bridge (L298 control logic, ideal supply).
// Speed on ENA, direction on IN1/IN2. A signed command sets both.
const byte enablePin = 5, in1 = 7, in2 = 8;

void setup() {
  pinMode(enablePin, OUTPUT);
  pinMode(in1, OUTPUT);
  pinMode(in2, OUTPUT);
  Serial.begin(9600);
}

void drive(int command) {
  digitalWrite(in1, command > 0);
  digitalWrite(in2, command < 0);
  analogWrite(enablePin, abs(command));
}`;
const centered = `  int knob = analogRead(A0);
  int offset = knob - 512;
  int command = 0;
  if (abs(offset) > 32) {
    int duty = map(abs(offset), 33, offset > 0 ? 511 : 512, 35, 255);
    command = offset > 0 ? duty : -duty;
  }
  drive(command);`;

export const sketches = {
  1: `// Each LED has its own clock. Try changing the three multipliers.
const byte red = 13, yellow = 12, green = 11;

void setup() {
  pinMode(red, OUTPUT);
  pinMode(yellow, OUTPUT);
  pinMode(green, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int beat = map(analogRead(A0), 0, 1023, 120, 600);
  unsigned long now = millis();
  bool a = (now / beat) % 2;
  bool b = (now / (beat * 2)) % 2;
  bool c = (now / (beat * 3)) % 2;
  digitalWrite(red, a);
  digitalWrite(yellow, b);
  digitalWrite(green, c);

  Serial.print(beat); Serial.print(',');
  Serial.print(a); Serial.print(',');
  Serial.print(b); Serial.print(',');
  Serial.println(c);
  delay(35);
}`,
  2: `// Each branch has a 220 ohm resistor. Estimate on-current with
// I = (5 V - LED forward voltage) / R. PWM changes the on-time.
void setup() {
  pinMode(2, INPUT_PULLUP);
  pinMode(9, OUTPUT);
  pinMode(10, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int knob = analogRead(A0);
  bool pressed = digitalRead(2) == LOW;
  int red = map(knob, 0, 1023, 0, 255);
  if (pressed) red = 255 - red;
  int green = 255 - red;
  analogWrite(9, red);
  analogWrite(10, green);

  Serial.print(knob); Serial.print(',');
  Serial.print(pressed); Serial.print(',');
  Serial.print(red); Serial.print(',');
  Serial.println(green);
  delay(35);
}`,
  3: `// Move the light slider. A 10k resistor and photoresistor form
// a voltage divider. A0 rises with light. D9 fades in the shade.
int smoothLight;

void setup() {
  pinMode(9, OUTPUT);
  Serial.begin(9600);
  smoothLight = analogRead(A0);
}

void loop() {
  int light = analogRead(A0);
  smoothLight = (3 * smoothLight + light) / 4;
  int glow = map(smoothLight, 0, 1023, 255, 0);
  analogWrite(9, glow);
  Serial.print(light); Serial.print(',');
  Serial.print(smoothLight); Serial.print(',');
  Serial.println(glow);
  delay(30);
}`,
  4: `// Move the target through three bands. No echo turns all LEDs off.
const int nearLimit = 30;
const int middleLimit = 80;

${rangeFinder}

void setup() {
  pinMode(7, OUTPUT);
  pinMode(8, INPUT);
  pinMode(13, OUTPUT);
  pinMode(12, OUTPUT);
  pinMode(11, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int cm = distanceCm();
  int zone = 0;
  if (cm > 0) {
    if (cm <= nearLimit) zone = 1;
    else if (cm <= middleLimit) zone = 2;
    else zone = 3;
  }
  digitalWrite(13, zone == 1);
  digitalWrite(12, zone == 2);
  digitalWrite(11, zone == 3);
  Serial.print(cm); Serial.print(',');
  Serial.println(zone);
  delay(65);
}`,
  5: `// A Uno + 10 NeoPixels stand in for the Circuit Playground ring.
// The head advances one pixel per tick. Wrap the tail through index 0.
${pixels}
int head = 0;

void setup() {
  ring.begin();
  Serial.begin(9600);
}

void loop() {
  int tick = map(analogRead(A0), 0, 1023, 240, 40);
  ring.clear();
  for (int i = 0; i < 5; i++) {
    int pixel = (head - i + 10) % 10;
    ring.setPixelColor(pixel, 240 >> i, 94 >> i, 24 >> i);
  }
  ring.show();
  Serial.print(head); Serial.print(',');
  Serial.println(tick);
  head = (head + 1) % 10;
  delay(tick);
}`,
  6: `// Cuff study. A simulated tilt switch stands in for a wrist gesture.
// At rest, breathe in blue. On tilt, send two gold lights around the cuff.
${pixels}
int count = 0;

void setup() {
  ring.begin();
  Serial.begin(9600);
}

void loop() {
  bool tilted = analogRead(A0) > 512;
  int pulse = 12 + abs(20 - count) * 5;
  int head = count % 10;
  for (int i = 0; i < 10; i++) {
    if (!tilted) ring.setPixelColor(i, 0, pulse, pulse + 30);
    else if (i == head || i == (head + 5) % 10)
      ring.setPixelColor(i, 255, 148, 30);
    else ring.setPixelColor(i, 9, 3, 0);
  }
  ring.show();
  Serial.print(tilted); Serial.print(',');
  Serial.print(head); Serial.print(',');
  Serial.println(pulse);
  count = (count + 1) % 40;
  delay(85);
}`,
  7: `// Two-way Serial. Studio's linked p5 board is the Processing-style
// receiver. Click the drawing to send an 'm' back to the Uno.
bool mirror = false;

void setup() {
  pinMode(9, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  while (Serial.available()) {
    if (Serial.read() == 'm') mirror = !mirror;
  }
  int knob = analogRead(A0);
  int pen = mirror ? 1023 - knob : knob;
  analogWrite(9, pen / 4);
  Serial.print(knob); Serial.print(',');
  Serial.print(pen); Serial.print(',');
  Serial.println(mirror);
  delay(32);
}`,
  8: `// The middle of the knob is a stop band. Cross it to reverse.
${bridge}

void loop() {
${centered}
  Serial.print(knob); Serial.print(',');
  Serial.println(command);
  delay(40);
}`,
  9: `// Ideal dual H-bridge (L298 logic): D8/D9 drive coil A, D10/D11
// drive coil B. One step per call keeps the speed control responsive.
#include <Stepper.h>
const int stepsPerTurn = 200;
Stepper rotor(stepsPerTurn, 8, 9, 10, 11);
int position = 0;
unsigned long sent = 0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int knob = analogRead(A0);
  int offset = knob - 512;
  int rpm = 0;
  if (abs(offset) > 32) {
    int direction = offset > 0 ? 1 : -1;
    rpm = direction * map(abs(offset), 33, offset > 0 ? 511 : 512, 4, 72);
    rotor.setSpeed(abs(rpm));
    rotor.step(direction);
    position = (position + direction + stepsPerTurn) % stepsPerTurn;
  }
  if (millis() - sent >= 50) {
    sent = millis();
    Serial.print(knob); Serial.print(',');
    Serial.print(rpm); Serial.print(',');
    Serial.println(position);
  }
}`,
  10: `// Both motors share the inputs. Channel B drives a 100:1 gearmotor
// with a 12-tooth driver and an 18-tooth follower. Predict ideal
// speeds in tenths of an RPM, then watch the simulated mesh.
${bridge}

void loop() {
${centered}
  long driver = command * 600L / 255;
  long follower = -driver * 12 / 18;
  Serial.print(command); Serial.print(',');
  Serial.print(driver); Serial.print(',');
  Serial.println(follower);
  delay(45);
}`,
  11: `// Drive the four-bar linkage. Model breakaway friction in code.
// Start above 100, then try 70 from both directions. The bridge
// itself has no bearing-friction or torque sensor.
${bridge}
bool moving = false;

void loop() {
  int demand = analogRead(A0) / 4;
  if (demand > 100) moving = true;
  if (demand < 45) moving = false;
  int command = moving ? demand : 0;
  drive(command);
  Serial.print(demand); Serial.print(',');
  Serial.println(command);
  delay(40);
}`,
  12: `// Sweep the yoke before cutting a slot. Leave 15 degrees of
// clearance at both ends. Compare travel near the ends and center.
${arm}

void setup() {
  arm.attach(9);
  Serial.begin(9600);
}

void loop() {
  int knob = analogRead(A0);
  int angle = map(knob, 0, 1023, 15, 165);
  arm.write(angle);
  Serial.print(knob); Serial.print(',');
  Serial.println(angle);
  delay(35);
}`,
  13: `// Proposal: can a visitor's approach make a gate retract?
// Drag the ball toward the sensor. A0 increases on approach.
// Separate thresholds prevent chatter when a visitor hesitates.
${arm}
bool openGate = false;

void setup() {
  arm.attach(9);
  Serial.begin(9600);
}

void loop() {
  int proximity = analogRead(A0);
  if (proximity > 700) openGate = true;
  if (proximity < 450) openGate = false;
  int angle = openGate ? 15 : 90;
  arm.write(angle);
  Serial.print(proximity); Serial.print(',');
  Serial.print(openGate); Serial.print(',');
  Serial.println(angle);
  delay(35);
}`,
  14: `// Prototype: approach, hold Park, then test a missing echo.
// A lost signal and the manual override both return the arm to rest.
${arm}
int angle = 20;

${rangeFinder}

void setup() {
  pinMode(2, INPUT_PULLUP);
  pinMode(7, OUTPUT);
  pinMode(8, INPUT);
  arm.attach(9);
  arm.write(angle);
  Serial.begin(9600);
}

void loop() {
  int cm = distanceCm();
  bool parked = digitalRead(2) == LOW;
  int target = map(constrain(cm, 10, 120), 10, 120, 160, 20);
  if (cm < 0 || parked) target = 20;
  angle += constrain(target - angle, -8, 8);
  arm.write(angle);
  Serial.print(cm); Serial.print(',');
  Serial.print(parked); Serial.print(',');
  Serial.print(target); Serial.print(',');
  Serial.println(angle);
  delay(65);
}`,
  15: `// Night bloom: light sensing, servo motion and addressable color.
// Cover the photoresistor to unfold. Hold Fold to close the flower.
${arm}
${pixels}
int opening = 0;

void setup() {
  pinMode(2, INPUT_PULLUP);
  arm.attach(9);
  ring.begin();
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(A0);
  bool folded = digitalRead(2) == LOW;
  int target = folded ? 0 : map(light, 0, 1023, 100, 0);
  opening += constrain(target - opening, -4, 4);
  int angle = map(opening, 0, 100, 20, 155);
  arm.write(angle);
  for (int i = 0; i < 10; i++) {
    int amount = constrain(opening - 10 * i, 0, 10);
    ring.setPixelColor(i, amount * 22, amount * 8, 14 + amount * 2);
  }
  ring.show();
  Serial.print(light); Serial.print(',');
  Serial.print(folded); Serial.print(',');
  Serial.print(opening); Serial.print(',');
  Serial.println(angle);
  delay(40);
}`
};
