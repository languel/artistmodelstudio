#include <EEPROM.h>
#include <SPI.h>
volatile int clicks, pulses, commandEdges;
void clicked() { clicks++; }
void command() { commandEdges++; }
void setup() {
  Serial.begin(115200);
  EEPROM.update(21, 42);
  Serial.println(EEPROM.read(21));
  SPI.begin();
  Serial.println(SPI.transfer(0x12));
  attachInterrupt(digitalPinToInterrupt(2), clicked, FALLING);
  attachInterrupt(digitalPinToInterrupt(3), command, FALLING);
  pinMode(6,OUTPUT);
  pinMode(5,INPUT);
  pinMode(9,INPUT_PULLUP);
  pinMode(7,INPUT_PULLUP);
  pinMode(8,INPUT_PULLUP);
  unsigned long v = 0;
  for (int i=0; i<24; i++) {
    digitalWrite(6,HIGH);
    v = v*2 + digitalRead(5);
    digitalWrite(6,LOW);
  }
  digitalWrite(6,HIGH);
  digitalWrite(6,LOW);
  Serial.println(v);
  pinMode(4, OUTPUT);
  digitalWrite(4,LOW);
  delay(2);
  pinMode(4, INPUT_PULLUP);
  byte b[5] = {};
  noInterrupts();
  while(digitalRead(4));
  while(!digitalRead(4));
  while(digitalRead(4));
  for(int i=0;i<40;i++){
    while(!digitalRead(4));
    delayMicroseconds(39);
    b[i/8] = (b[i/8]<<1) | digitalRead(4);
    while(digitalRead(4));
  }
  interrupts();
  for(int i=0;i<5;i++) Serial.println(b[i]);
}
bool previous = true;
void loop(){
  bool high = digitalRead(7);
  if(previous && !high) pulses++;
  previous = high;
  if (millis()>450) {
    Serial.print(clicks); Serial.print(','); Serial.print(pulses); Serial.print(','); Serial.print(commandEdges); Serial.print(','); Serial.println(digitalRead(9));
    while(true);
  }
}
