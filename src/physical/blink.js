export const BLINK = `const int led = LED_BUILTIN;
bool on = false;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  on = !on;
  digitalWrite(led, on);
  Serial.print("led ");
  Serial.println(on);
  unsigned long start = millis();
  while (millis() - start < 500) {
    if (Serial.available() && Serial.read() == '\\n') break;
  }
}
`;
