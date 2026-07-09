/*
  CanSat Telemetry Serial Simulator

  Upload this sketch to an Arduino-compatible board, then connect the board
  to the browser GCS using the Web Serial "Connect Serial" button.

  Packet format:
  PACKET_ID,TIME,ALTITUDE,PRESSURE,TEMPERATURE,DESCENT_RATE,VOLTAGE,LATITUDE,LONGITUDE,GPS_STATUS,ROLL,PITCH,YAW,PAYLOAD_SEPARATED,PARACHUTE_STATUS
*/

unsigned long lastPacketTime = 0;
const unsigned long packetInterval = 1000;

long packetId = 100;
unsigned long missionSeconds = 0;

float altitude = 500.0;
float pressure = 956.0;
float temperature = 29.0;
float descentRate = 8.7;
float voltage = 8.20;
float latitude = 17.3850;
float longitude = 78.4867;
float roll = 0.0;
float pitch = 0.0;
float yaw = 120.0;

int gpsStatus = 1;
int payloadSeparated = 0;
int parachuteStatus = 0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  unsigned long now = millis();

  if (now - lastPacketTime >= packetInterval) {
    lastPacketTime = now;
    updateTelemetryValues();
    printTelemetryPacket();
  }
}

void updateTelemetryValues() {
  packetId++;
  missionSeconds++;

  // ALTITUDE: CanSat descends gradually until it reaches the ground.
  altitude = altitude - descentRate;
  if (altitude < 0.0) {
    altitude = 0.0;
  }

  // PRESSURE: pressure rises slightly as altitude decreases.
  pressure = 956.0 + ((500.0 - altitude) * 0.11);

  // TEMPERATURE: small slow variation around normal ambient temperature.
  temperature = 29.0 + (sin(missionSeconds * 0.18) * 1.5);

  // DESCENT_RATE: usually safe between 8 and 10 m/s, sometimes unsafe.
  descentRate = 8.8 + (sin(missionSeconds * 0.35) * 0.8);
  if (missionSeconds % 15 == 0 || missionSeconds % 16 == 0) {
    descentRate = 11.4;
  }

  // VOLTAGE: battery slowly decreases over time.
  voltage = voltage - 0.005;
  if (voltage < 7.1) {
    voltage = 7.1;
  }

  // LATITUDE and LONGITUDE: small movement to simulate ground track.
  latitude = latitude + 0.00008;
  longitude = longitude + 0.00005;

  // GPS_STATUS: 1 means available, 0 means unavailable.
  gpsStatus = 1;
  if (missionSeconds % 20 == 0 || missionSeconds % 21 == 0) {
    gpsStatus = 0;
  }

  // ROLL, PITCH, YAW: slow orientation changes.
  roll = sin(missionSeconds * 0.22) * 18.0;
  pitch = cos(missionSeconds * 0.18) * 10.0;
  yaw = yaw + 4.0;
  if (yaw >= 360.0) {
    yaw = yaw - 360.0;
  }

  // PAYLOAD_SEPARATED: stays 0 early, then becomes 1 after separation.
  payloadSeparated = 0;
  if (missionSeconds >= 30) {
    payloadSeparated = 1;
  }

  // PARACHUTE_STATUS: 0 normal, 1 emergency parachute activated sometimes.
  parachuteStatus = 0;
  if (missionSeconds % 35 == 0 || missionSeconds % 36 == 0) {
    parachuteStatus = 1;
  }
}

void printTelemetryPacket() {
  // PACKET_ID: unique packet number.
  Serial.print(packetId);
  Serial.print(",");

  // TIME: mission elapsed time in HH:MM:SS.
  printMissionTime();
  Serial.print(",");

  // ALTITUDE: meters.
  Serial.print(altitude, 1);
  Serial.print(",");

  // PRESSURE: kilopascals.
  Serial.print(pressure, 1);
  Serial.print(",");

  // TEMPERATURE: degrees Celsius.
  Serial.print(temperature, 1);
  Serial.print(",");

  // DESCENT_RATE: meters per second.
  Serial.print(descentRate, 1);
  Serial.print(",");

  // VOLTAGE: battery voltage.
  Serial.print(voltage, 2);
  Serial.print(",");

  // LATITUDE: decimal degrees.
  Serial.print(latitude, 6);
  Serial.print(",");

  // LONGITUDE: decimal degrees.
  Serial.print(longitude, 6);
  Serial.print(",");

  // GPS_STATUS: 1 available, 0 unavailable.
  Serial.print(gpsStatus);
  Serial.print(",");

  // ROLL: degrees.
  Serial.print(roll, 1);
  Serial.print(",");

  // PITCH: degrees.
  Serial.print(pitch, 1);
  Serial.print(",");

  // YAW: degrees.
  Serial.print(yaw, 1);
  Serial.print(",");

  // PAYLOAD_SEPARATED: 1 separated, 0 attached.
  Serial.print(payloadSeparated);
  Serial.print(",");

  // PARACHUTE_STATUS: 1 activated, 0 inactive.
  Serial.println(parachuteStatus);
}

void printMissionTime() {
  unsigned long hours = missionSeconds / 3600;
  unsigned long minutes = (missionSeconds % 3600) / 60;
  unsigned long seconds = missionSeconds % 60;

  printTwoDigits(hours);
  Serial.print(":");
  printTwoDigits(minutes);
  Serial.print(":");
  printTwoDigits(seconds);
}

void printTwoDigits(unsigned long value) {
  if (value < 10) {
    Serial.print("0");
  }

  Serial.print(value);
}
