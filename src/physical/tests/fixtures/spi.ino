#include <SD.h>
#include <Wire.h>
#include <SPI.h>

void tft(bool data, byte v) {
  digitalWrite(9, data);
  SPI.transfer(v);
}

void setup() {
  Serial.begin(115200);
  pinMode(8,OUTPUT);
  pinMode(9,OUTPUT);
  pinMode(10,OUTPUT);
  digitalWrite(8,HIGH);
  digitalWrite(10,HIGH);
  SPI.begin();
  digitalWrite(8,LOW);
  tft(0,0x29);
  tft(0,0x36); tft(1,0x48);
  tft(0,0x2a); tft(1,0); tft(1,1); tft(1,0); tft(1,2);
  tft(0,0x2b); tft(1,0); tft(1,1); tft(1,0); tft(1,1);
  tft(0,0x2c); tft(1,0xf8); tft(1,0); tft(1,7); tft(1,0xe0);
  digitalWrite(8,HIGH);
  Wire.begin();
  Wire.beginTransmission(0x3c);
  Wire.write(0x00);
  Wire.write(0xaf);
  Wire.write(0x20);
  Wire.write(0x00);
  Wire.endTransmission();
  Wire.beginTransmission(0x3c);
  Wire.write(0x40); Wire.write(0x7e); Wire.write(0xff);
  Serial.println(Wire.endTransmission());
  if (!SD.begin(10)) { Serial.println("No card"); return; }
  Serial.println("Card ready");
  File logFile = SD.open("LOG.TXT",FILE_WRITE);
  if (!logFile) { Serial.println("Cannot write"); return; }
  logFile.println("Studio");
  logFile.close();
  File reopened = SD.open("LOG.TXT");
  while (reopened.available()) Serial.write(reopened.read());
  reopened.close();
}
void loop() {}
