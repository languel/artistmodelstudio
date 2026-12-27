// Arduino in the Studio editor. Preserve the C++ grammar, indentation and bracket rules.
import { cpp } from '@codemirror/lang-cpp';
import { autocompletion, completeFromList } from '@codemirror/autocomplete';
import { hoverTooltip } from '@codemirror/view';

const calls = {
  setup: 'void setup() — called once after reset',
  loop: 'void loop() — repeats while the board is powered',
  pinMode: 'pinMode(pin, INPUT | INPUT_PULLUP | OUTPUT)',
  digitalWrite: 'digitalWrite(pin, HIGH | LOW)',
  digitalRead: 'digitalRead(pin) → HIGH or LOW',
  analogRead: 'analogRead(pin) → 0…1023',
  analogWrite: 'analogWrite(pin, value) — PWM duty cycle, 0…255',
  analogReference: 'analogReference(type)',
  delay: 'delay(milliseconds)', delayMicroseconds: 'delayMicroseconds(us)',
  millis: 'millis() → milliseconds since reset', micros: 'micros() → microseconds since reset',
  pulseIn: 'pulseIn(pin, state, timeout) → microseconds',
  tone: 'tone(pin, frequency, duration)', noTone: 'noTone(pin)',
  constrain: 'constrain(value, min, max)', map: 'map(value, fromLow, fromHigh, toLow, toHigh)',
  random: 'random(min, max)', randomSeed: 'randomSeed(value)',
  attachInterrupt: 'attachInterrupt(digitalPinToInterrupt(pin), handler, mode)',
  detachInterrupt: 'detachInterrupt(interrupt)', digitalPinToInterrupt: 'digitalPinToInterrupt(pin)',
  shiftIn: 'shiftIn(dataPin, clockPin, bitOrder)', shiftOut: 'shiftOut(dataPin, clockPin, bitOrder, value)'
};
const serial = {
  begin: 'begin(baud) — match the monitor baud rate', end: 'end()', available: 'available() → buffered byte count',
  read: 'read() → next byte or -1', readStringUntil: 'readStringUntil(terminator)',
  peek: 'peek() → next byte without consuming it', parseInt: 'parseInt() → long',
  print: 'print(value, format)', println: 'println(value, format) — append CR and LF',
  write: 'write(bytes, length)', flush: 'flush() — wait for transmission', setTimeout: 'setTimeout(milliseconds)'
};
const list = entries => Object.entries(entries).map(([label, detail]) => ({ label, detail, type: 'function' }));
const globals = completeFromList([
  ...list(calls),
  ...'Serial Serial1 Serial2 Serial3 Wire SPI Servo String byte boolean'.split(' ').map(label => ({ label, type: 'variable' })),
  ...['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'CHANGE', 'RISING', 'FALLING',
    ...Array.from({length: 16}, (_, i) => 'A' + i)].map(label => ({ label, type: 'constant' }))
]);
const methods = completeFromList(list(serial));
const hover = hoverTooltip((view, pos) => {
  const word = view.state.wordAt(pos);
  if (!word) return null;
  const text = view.state.sliceDoc(word.from, word.to);
  const detail = Object.hasOwn(calls, text) ? calls[text] : Object.hasOwn(serial, text) ? serial[text] : null;
  if (!detail) return null;
  return { pos: word.from, end: word.to, above: true, create() {
    const dom = document.createElement('div'); dom.className = 'cm-hover-doc'; dom.textContent = detail;
    return { dom };
  } };
});
export const arduinoLanguage = help => [cpp(), ...(help ? [
  autocompletion({ override: [context => context.matchBefore(/\bSerial\d?\.\w*$/) ? methods(context) : globals(context)], icons: false }), hover
] : [])];
