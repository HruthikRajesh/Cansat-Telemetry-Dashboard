let telemetryTimer = null;
let packetId = 100;
let missionSeconds = 0;
let currentAltitude = 450;
let missionStage = "IDLE";
let manualSeparationCommanded = false;
let emergencyParachuteCommanded = false;
let redundantActivationCommanded = false;

var telemetryLogs = [];

const display = {};
const charts = {};
const chartLabels = [];
const maxChartPoints = 60;
const gpsPathCoordinates = [];

let gpsMap = null;
let gpsMarker = null;
let gpsPath = null;
let cameraStream = null;
let serialPort = null;
let serialReader = null;
let keepReadingSerial = false;
let serialBuffer = "";

document.addEventListener("DOMContentLoaded", function () {
  cacheDisplayElements();
  setupTelemetryButtons();
  initializeCharts();
  initializeMap();
  loadCameraDevices();
  renderFaultIndicators("0000");
  console.log("CanSat GCS telemetry simulator loaded.");
});

function cacheDisplayElements() {
  display.startButton = document.getElementById("start-telemetry-btn");
  display.stopButton = document.getElementById("stop-telemetry-btn");
  display.connectSerialButton = document.getElementById("connect-serial-btn");
  display.abortButton = document.getElementById("abort-btn");
  display.syncTimeButton = document.getElementById("sync-time-btn");
  display.resetPacketButton = document.getElementById("reset-packet-btn");
  display.manualSeparationButton = document.getElementById("manual-separation-btn");
  display.emergencyParachuteButton = document.getElementById("emergency-parachute-btn");
  display.redundantActivationButton = document.getElementById("redundant-activation-btn");
  display.exportGraphButton = document.getElementById("export-graph-btn");
  display.missionTime = document.getElementById("mission-time");
  display.packetCount = document.getElementById("packet-count");
  display.flightMode = document.getElementById("flight-mode");
  display.commandLink = document.getElementById("command-link");
  display.commandStatus = document.getElementById("command-status");
  display.serialStatus = document.getElementById("serial-status");
  display.serialBrowserWarning = document.getElementById("serial-browser-warning");
  display.errorCodeBox = document.getElementById("error-code-box");
  display.errorCodeValue = document.getElementById("error-code-value");
  display.faultMessage = document.getElementById("fault-message");
  display.faultBadge = document.getElementById("fault-state-badge");
  display.faultList = document.getElementById("fault-list");
  display.containerAltitude = document.getElementById("container-altitude");
  display.containerPressure = document.getElementById("container-pressure");
  display.containerTemperature = document.getElementById("container-temperature");
  display.containerVoltage = document.getElementById("container-voltage");
  display.payloadDescentRate = document.getElementById("payload-descent-rate");
  display.payloadGpsStatus = document.getElementById("payload-gps-status");
  display.payloadSeparated = document.getElementById("payload-separated");
  display.payloadParachuteStatus = document.getElementById("payload-parachute-status");
  display.roll = document.getElementById("roll-value");
  display.pitch = document.getElementById("pitch-value");
  display.yaw = document.getElementById("yaw-value");
  display.gpsMapStatus = document.getElementById("gps-map-status");
  display.horizon = document.getElementById("horizon-model");
  display.orientationCube = document.getElementById("orientation-cube");
  display.cameraSelect = document.getElementById("camera-select");
  display.startCameraButton = document.getElementById("start-camera-btn");
  display.stopCameraButton = document.getElementById("stop-camera-btn");
  display.cameraStatus = document.getElementById("camera-status");
  display.cameraStream = document.getElementById("camera-stream");
  display.cameraMessage = document.getElementById("camera-message");
  display.exportCsvButton = document.getElementById("export-csv-btn");
  display.tableBody = document.getElementById("telemetry-table-body");
}

function setupTelemetryButtons() {
  display.startButton.addEventListener("click", startTelemetry);
  display.stopButton.addEventListener("click", stopTelemetry);
  display.connectSerialButton.addEventListener("click", connectSerial);
  display.abortButton.addEventListener("click", function () {
    runMissionCommand("ABORT", "Abort command issued");
  });
  display.syncTimeButton.addEventListener("click", syncPCTime);
  display.resetPacketButton.addEventListener("click", resetPacketData);
  display.manualSeparationButton.addEventListener("click", manualSeparationCommand);
  display.emergencyParachuteButton.addEventListener("click", emergencyParachuteCommand);
  display.redundantActivationButton.addEventListener("click", redundantActivationCommand);
  display.exportGraphButton.addEventListener("click", exportGraph);
  display.startCameraButton.addEventListener("click", startCamera);
  display.stopCameraButton.addEventListener("click", stopCamera);
  display.exportCsvButton.addEventListener("click", exportCSV);
  display.stopButton.disabled = true;
  display.stopCameraButton.disabled = true;
  setSerialStatus("Disconnected");

  if (!("serial" in navigator)) {
    display.serialBrowserWarning.textContent = "Web Serial is not supported here. Use Chrome or Edge on localhost/HTTPS.";
  }
}

function initializeCharts() {
  if (typeof Chart === "undefined") {
    console.warn("Chart.js did not load. Graphs will stay inactive.");
    return;
  }

  Chart.defaults.color = "#8ba3b7";
  Chart.defaults.borderColor = "rgba(139, 163, 183, 0.18)";
  Chart.defaults.font.family = "Arial, Helvetica, sans-serif";

  charts.altitude = createTelemetryChart("altitude-chart", "Altitude vs Time", "Altitude (m)", "#39c6d6");
  charts.pressure = createTelemetryChart("pressure-chart", "Pressure vs Time", "Pressure (kPa)", "#62d394");
  charts.temperature = createTelemetryChart("temperature-chart", "Temperature vs Time", "Temperature (C)", "#f4c95d");
  charts.descentRate = createTelemetryChart("descent-rate-chart", "Descent Rate vs Time", "Descent Rate (m/s)", "#ff8f5d");
  charts.voltage = createTelemetryChart("voltage-chart", "Battery Voltage vs Time", "Voltage (V)", "#ff5d6c");
}

function createTelemetryChart(canvasId, title, label, color) {
  const canvas = document.getElementById(canvasId);

  return new Chart(canvas, {
    type: "line",
    data: {
      labels: chartLabels,
      datasets: [{
        label: label,
        data: [],
        borderColor: color,
        backgroundColor: `${color}22`,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 3,
        tension: 0.25,
        fill: true
      }]
    },
    plugins: [{
      id: "darkCanvasBackground",
      beforeDraw: function (chart) {
        const context = chart.ctx;

        context.save();
        context.globalCompositeOperation = "destination-over";
        context.fillStyle = "#050b12";
        context.fillRect(0, 0, chart.width, chart.height);
        context.restore();
      }
    }],
    options: {
      animation: false,
      maintainAspectRatio: false,
      responsive: true,
      plugins: {
        legend: {
          labels: {
            boxWidth: 10
          }
        },
        title: {
          display: true,
          text: title,
          color: "#e8f1f8"
        }
      },
      scales: {
        x: {
          ticks: {
            maxTicksLimit: 6
          }
        },
        y: {
          beginAtZero: false,
          ticks: {
            maxTicksLimit: 5
          }
        }
      }
    }
  });
}

function initializeMap() {
  const startPosition = [17.3850, 78.4867];

  if (typeof L === "undefined") {
    display.gpsMapStatus.textContent = "Leaflet unavailable";
    console.warn("Leaflet.js did not load. GPS map will stay inactive.");
    return;
  }

  gpsMap = L.map("gps-map", {
    zoomControl: true
  }).setView(startPosition, 15);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(gpsMap);

  gpsMarker = L.marker(startPosition).addTo(gpsMap);
  gpsPath = L.polyline([], {
    color: "#39c6d6",
    weight: 4,
    opacity: 0.85
  }).addTo(gpsMap);

  display.gpsMapStatus.textContent = "Waiting for GPS";
}

async function loadCameraDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    setCameraStatus("ERROR", "Camera API is not supported in this browser.");
    display.cameraSelect.innerHTML = '<option value="">No camera API</option>';
    return;
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cameras = devices.filter(function (device) {
      return device.kind === "videoinput";
    });

    renderCameraOptions(cameras);
  } catch (error) {
    setCameraStatus("ERROR", "Unable to load camera list.");
    display.cameraSelect.innerHTML = '<option value="">Camera list unavailable</option>';
  }
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setCameraStatus("ERROR", "Camera API is not supported in this browser.");
    return;
  }

  stopCamera(true);
  setCameraStatus("STARTING", "Requesting camera permission...");

  const selectedDeviceId = display.cameraSelect.value;
  const videoConstraints = selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true;

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: false
    });

    display.cameraStream.srcObject = cameraStream;
    display.startCameraButton.disabled = true;
    display.stopCameraButton.disabled = false;
    setCameraStatus("LIVE", "Camera stream live");
    await loadCameraDevices();
  } catch (error) {
    cameraStream = null;
    display.cameraStream.srcObject = null;
    display.startCameraButton.disabled = false;
    display.stopCameraButton.disabled = true;

    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      setCameraStatus("ERROR", "Camera permission denied.");
    } else {
      setCameraStatus("ERROR", "Unable to start camera.");
    }
  }
}

function stopCamera(silent) {
  if (cameraStream) {
    cameraStream.getTracks().forEach(function (track) {
      track.stop();
    });
  }

  cameraStream = null;
  display.cameraStream.srcObject = null;
  display.startCameraButton.disabled = false;
  display.stopCameraButton.disabled = true;

  if (!silent) {
    setCameraStatus("STOPPED", "Camera stream stopped");
  }
}

function renderCameraOptions(cameras) {
  if (cameras.length === 0) {
    display.cameraSelect.innerHTML = '<option value="">No cameras found</option>';
    return;
  }

  display.cameraSelect.innerHTML = "";

  cameras.forEach(function (camera, index) {
    const option = document.createElement("option");
    option.value = camera.deviceId;
    option.textContent = camera.label || `Camera ${index + 1}`;
    display.cameraSelect.appendChild(option);
  });
}

function startTelemetry() {
  if (telemetryTimer !== null) {
    return;
  }

  display.commandLink.textContent = "Streaming";
  display.startButton.disabled = true;
  display.stopButton.disabled = false;
  handleTelemetryTick();
  telemetryTimer = setInterval(handleTelemetryTick, 1000);
}

function stopTelemetry() {
  clearInterval(telemetryTimer);
  telemetryTimer = null;
  display.commandLink.textContent = "Stopped";
  display.startButton.disabled = false;
  display.stopButton.disabled = true;
}

function syncPCTime() {
  missionSeconds = 0;
  runMissionCommand("SYNC_TIME", `PC time synced at ${getCurrentTimeString()}`);
  display.missionTime.textContent = getCurrentTimeString();
}

function resetPacketData() {
  packetId = 100;
  missionSeconds = 0;
  currentAltitude = 450;
  missionStage = "IDLE";
  manualSeparationCommanded = false;
  emergencyParachuteCommanded = false;
  redundantActivationCommanded = false;
  telemetryLogs.length = 0;
  chartLabels.length = 0;
  gpsPathCoordinates.length = 0;

  resetCharts();
  resetMapPath();
  renderFaultIndicators("0000");
  updateIdleTelemetryDisplay();
  display.tableBody.innerHTML = '<tr><td colspan="6">Waiting for telemetry...</td></tr>';
  runMissionCommand("RESET_PACKET", "Packet counter and telemetry log reset");
}

function manualSeparationCommand() {
  manualSeparationCommanded = true;
  runMissionCommand("MANUAL_SEPARATION", "Manual separation command sent");
}

function emergencyParachuteCommand() {
  emergencyParachuteCommanded = true;
  runMissionCommand("EMERGENCY_PARACHUTE", "Emergency parachute deployment command sent");
}

function redundantActivationCommand() {
  redundantActivationCommanded = true;
  runMissionCommand("REDUNDANT_ACTIVATION", "Redundant activation command sent");
}

function runMissionCommand(command, message) {
  updateCommandStatus(message);
  writeSerialCommand(command);
}

async function connectSerial() {
  if (!("serial" in navigator)) {
    setSerialStatus("Unsupported");
    display.serialBrowserWarning.textContent = "Web Serial is not supported here. Use Chrome or Edge on localhost/HTTPS.";
    return;
  }

  try {
    serialPort = await navigator.serial.requestPort();
    await serialPort.open({ baudRate: 9600 });
    keepReadingSerial = true;
    serialBuffer = "";
    setSerialStatus("Connected");
    display.serialBrowserWarning.textContent = "Web Serial works best in Chrome or Edge on localhost/HTTPS.";
    display.commandLink.textContent = "Serial";
    display.connectSerialButton.disabled = true;
    readSerialData();
  } catch (error) {
    setSerialStatus("Error");

    if (error.name === "NotFoundError") {
      display.serialBrowserWarning.textContent = "No serial port was selected.";
    } else {
      display.serialBrowserWarning.textContent = "Serial connection failed. Check browser support, cable, and port permissions.";
    }
  }
}

async function readSerialData() {
  const textDecoder = new TextDecoderStream();
  const readableStreamClosed = serialPort.readable.pipeTo(textDecoder.writable);

  serialReader = textDecoder.readable.getReader();

  try {
    while (keepReadingSerial) {
      const result = await serialReader.read();

      if (result.done) {
        break;
      }

      processSerialChunk(result.value);
    }
  } catch (error) {
    setSerialStatus("Error");
    display.serialBrowserWarning.textContent = "Serial read error. Reconnect the device and try again.";
  } finally {
    if (serialReader) {
      serialReader.releaseLock();
    }

    await readableStreamClosed.catch(function () {});
    await closeSerialPort();
    display.connectSerialButton.disabled = false;
  }
}

function processSerialChunk(chunk) {
  serialBuffer += chunk;

  const lines = serialBuffer.split(/\r?\n/);
  serialBuffer = lines.pop();

  lines.forEach(function (line) {
    const accepted = handleTelemetryPacket(line);

    if (accepted) {
      setSerialStatus("Receiving");
      display.commandLink.textContent = "Serial Live";
    }
  });
}

function handleTelemetryTick() {
  const packet = generateDummyPacket();

  handleTelemetryPacket(packet);
}

function handleTelemetryPacket(packetLine) {
  if (!isValidTelemetryLine(packetLine)) {
    return false;
  }

  const parsedPacket = parseTelemetryPacket(packetLine.trim());

  if (!isValidParsedPacket(parsedPacket)) {
    return false;
  }

  telemetryLogs.push(parsedPacket);
  missionSeconds = telemetryLogs.length;
  updateMissionStage(parsedPacket);
  updateErrorCode(parsedPacket);
  updateTelemetryDisplay(parsedPacket);
  updateCharts(parsedPacket);
  updateMap(parsedPacket);
  updateOrientation(parsedPacket);
  addTelemetryLogRow(parsedPacket);
  return true;
}

function generateDummyPacket() {
  packetId += 1;
  missionSeconds += 1;
  currentAltitude = Math.max(0, currentAltitude - randomNumber(5, 12));

  const time = getCurrentTimeString();
  const altitude = currentAltitude.toFixed(1);
  const pressure = (1013.25 - currentAltitude * 0.11).toFixed(1);
  const temperature = randomNumber(25, 34).toFixed(1);
  const descentRate = randomNumber(6, 11).toFixed(1);
  const voltage = randomNumber(7.2, 8.2).toFixed(1);
  const latitude = (17.3850 + randomNumber(-0.003, 0.003)).toFixed(4);
  const longitude = (78.4867 + randomNumber(-0.003, 0.003)).toFixed(4);
  const gpsStatus = Math.random() > 0.08 ? 1 : 0;
  const roll = randomNumber(-18, 18).toFixed(1);
  const pitch = randomNumber(-12, 12).toFixed(1);
  const yaw = randomNumber(0, 359).toFixed(1);
  const payloadSeparated = manualSeparationCommanded || missionSeconds > 25 ? 1 : 0;
  const parachuteStatus = emergencyParachuteCommanded || currentAltitude < 80 ? 1 : 0;

  return [
    packetId,
    time,
    altitude,
    pressure,
    temperature,
    descentRate,
    voltage,
    latitude,
    longitude,
    gpsStatus,
    roll,
    pitch,
    yaw,
    payloadSeparated,
    parachuteStatus
  ].join(",");
}

function parseTelemetryPacket(packet) {
  const fields = packet.split(",");

  return {
    packetId: Number(fields[0]),
    time: fields[1],
    altitude: Number(fields[2]),
    pressure: Number(fields[3]),
    temperature: Number(fields[4]),
    descentRate: Number(fields[5]),
    voltage: Number(fields[6]),
    latitude: Number(fields[7]),
    longitude: Number(fields[8]),
    gpsStatus: Number(fields[9]),
    roll: Number(fields[10]),
    pitch: Number(fields[11]),
    yaw: Number(fields[12]),
    payloadSeparated: Number(fields[13]),
    parachuteStatus: Number(fields[14])
  };
}

function isValidTelemetryLine(packetLine) {
  if (!packetLine || packetLine.trim() === "") {
    return false;
  }

  return packetLine.trim().split(",").length === 15;
}

function isValidParsedPacket(packet) {
  const numericFields = [
    "packetId",
    "altitude",
    "pressure",
    "temperature",
    "descentRate",
    "voltage",
    "latitude",
    "longitude",
    "gpsStatus",
    "roll",
    "pitch",
    "yaw",
    "payloadSeparated",
    "parachuteStatus"
  ];

  return numericFields.every(function (fieldName) {
    return Number.isFinite(packet[fieldName]);
  });
}

function updateTelemetryDisplay(packet) {
  display.missionTime.textContent = formatMissionTime(missionSeconds);
  display.packetCount.textContent = String(telemetryLogs.length).padStart(4, "0");
  display.flightMode.textContent = missionStage;
  display.containerAltitude.textContent = `${packet.altitude.toFixed(1)} m`;
  display.containerPressure.textContent = `${packet.pressure.toFixed(1)} kPa`;
  display.containerTemperature.textContent = `${packet.temperature.toFixed(1)} C`;
  display.containerVoltage.textContent = `${packet.voltage.toFixed(1)} V`;
  display.payloadDescentRate.textContent = `${packet.descentRate.toFixed(1)} m/s`;
  display.payloadGpsStatus.textContent = packet.gpsStatus === 1 ? "Locked" : "Searching";
  display.payloadSeparated.textContent = packet.payloadSeparated === 1 ? "Separated" : "Attached";
  display.payloadParachuteStatus.textContent = packet.parachuteStatus === 1 ? "Deployed" : "Stowed";
  display.roll.textContent = `${formatSignedNumber(packet.roll)} deg`;
  display.pitch.textContent = `${formatSignedNumber(packet.pitch)} deg`;
  display.yaw.textContent = `${packet.yaw.toFixed(1)} deg`;
}

function addTelemetryLogRow(packet) {
  if (telemetryLogs.length === 1) {
    display.tableBody.innerHTML = "";
  }

  const row = document.createElement("tr");
  row.innerHTML = `
    <td>${packet.time}</td>
    <td>${packet.packetId}</td>
    <td>${packet.altitude.toFixed(1)} m</td>
    <td>${packet.temperature.toFixed(1)} C</td>
    <td>${packet.gpsStatus === 1 ? "Locked" : "Searching"}</td>
    <td>${getPacketStatus(packet)}</td>
  `;

  display.tableBody.prepend(row);
  trimTelemetryTable();
}

function updateCharts(data) {
  if (!charts.altitude) {
    return;
  }

  chartLabels.push(data.time);
  charts.altitude.data.datasets[0].data.push(data.altitude);
  charts.pressure.data.datasets[0].data.push(data.pressure);
  charts.temperature.data.datasets[0].data.push(data.temperature);
  charts.descentRate.data.datasets[0].data.push(data.descentRate);
  charts.voltage.data.datasets[0].data.push(data.voltage);

  if (chartLabels.length > maxChartPoints) {
    chartLabels.shift();

    Object.values(charts).forEach(function (chart) {
      chart.data.datasets[0].data.shift();
    });
  }

  Object.values(charts).forEach(function (chart) {
    chart.update("none");
  });
}

function updateMap(data) {
  if (!gpsMap || !gpsMarker || !gpsPath) {
    return;
  }

  if (data.gpsStatus === 0) {
    display.gpsMapStatus.textContent = "GPS unavailable";
    return;
  }

  const position = [data.latitude, data.longitude];

  display.gpsMapStatus.textContent = `${data.latitude.toFixed(4)}, ${data.longitude.toFixed(4)}`;
  gpsMarker.setLatLng(position);
  gpsPathCoordinates.push(position);
  gpsPath.setLatLngs(gpsPathCoordinates);
  gpsMap.panTo(position, { animate: true, duration: 0.25 });
}

function updateOrientation(data) {
  const roll = data.roll;
  const pitch = data.pitch;
  const yaw = data.yaw;

  display.roll.textContent = `${formatSignedNumber(roll)} deg`;
  display.pitch.textContent = `${formatSignedNumber(pitch)} deg`;
  display.yaw.textContent = `${yaw.toFixed(1)} deg`;
  display.horizon.style.transform = `rotate(${roll}deg) translateY(${pitch * 1.5}px)`;
  display.orientationCube.style.transform = `rotateZ(${roll}deg) rotateX(${-pitch}deg) rotateY(${yaw}deg)`;
}

function exportGraph() {
  if (!charts.altitude) {
    alert("Altitude graph is not ready yet.");
    return;
  }

  const link = document.createElement("a");
  link.href = charts.altitude.toBase64Image("image/png", 1);
  link.download = `altitude-graph-${Date.now()}.png`;
  link.click();
}

function exportCSV() {
  const headers = [
    "PACKET_ID",
    "TIME",
    "ALTITUDE",
    "PRESSURE",
    "TEMPERATURE",
    "DESCENT_RATE",
    "VOLTAGE",
    "LATITUDE",
    "LONGITUDE",
    "GPS_STATUS",
    "ROLL",
    "PITCH",
    "YAW",
    "PAYLOAD_SEPARATED",
    "PARACHUTE_STATUS"
  ];

  const rows = telemetryLogs.map(function (packet) {
    return [
      packet.packetId,
      packet.time,
      packet.altitude,
      packet.pressure,
      packet.temperature,
      packet.descentRate,
      packet.voltage,
      packet.latitude,
      packet.longitude,
      packet.gpsStatus,
      packet.roll,
      packet.pitch,
      packet.yaw,
      packet.payloadSeparated,
      packet.parachuteStatus
    ].join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
  const csvBlob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const downloadUrl = URL.createObjectURL(csvBlob);
  const link = document.createElement("a");

  link.href = downloadUrl;
  link.download = "cansat_telemetry_log.csv";
  link.click();
  URL.revokeObjectURL(downloadUrl);
}

function setCameraStatus(status, message) {
  display.cameraStatus.textContent = status;
  display.cameraStatus.className = "badge muted";
  display.cameraMessage.textContent = message;

  if (status === "LIVE") {
    display.cameraStatus.className = "badge clear";
  } else if (status === "STARTING") {
    display.cameraStatus.className = "badge warning";
  } else if (status === "ERROR") {
    display.cameraStatus.className = "badge fault";
  }
}

function updateCommandStatus(message) {
  display.commandStatus.textContent = message;
  display.commandStatus.style.color = "#7df4ff";
}

async function writeSerialCommand(command) {
  if (!serialPort || !serialPort.writable) {
    return;
  }

  let writer = null;

  try {
    writer = serialPort.writable.getWriter();
    const encodedCommand = new TextEncoder().encode(`${command}\n`);

    await writer.write(encodedCommand);
  } catch (error) {
    updateCommandStatus(`${command} queued locally; serial write failed`);
  } finally {
    if (writer) {
      writer.releaseLock();
    }
  }
}

async function closeSerialPort() {
  keepReadingSerial = false;

  if (!serialPort) {
    return;
  }

  try {
    await serialPort.close();
  } catch (error) {
    // The port may already be closed by the browser or device disconnect.
  } finally {
    serialPort = null;
  }
}

function resetCharts() {
  Object.values(charts).forEach(function (chart) {
    chart.data.datasets[0].data = [];
    chart.update("none");
  });
}

function resetMapPath() {
  if (gpsPath) {
    gpsPath.setLatLngs([]);
  }

  display.gpsMapStatus.textContent = "Waiting for GPS";
}

function updateIdleTelemetryDisplay() {
  display.missionTime.textContent = "00:00:00";
  display.packetCount.textContent = "0000";
  display.flightMode.textContent = "IDLE";
  display.containerAltitude.textContent = "-- m";
  display.containerPressure.textContent = "-- kPa";
  display.containerTemperature.textContent = "-- C";
  display.containerVoltage.textContent = "-- V";
  display.payloadDescentRate.textContent = "-- m/s";
  display.payloadGpsStatus.textContent = "--";
  display.payloadSeparated.textContent = "--";
  display.payloadParachuteStatus.textContent = "--";
  display.roll.textContent = "-- deg";
  display.pitch.textContent = "-- deg";
  display.yaw.textContent = "-- deg";
  display.horizon.style.transform = "rotate(0deg) translateY(0px)";
  display.orientationCube.style.transform = "rotateZ(0deg) rotateX(0deg) rotateY(0deg)";
}

function setSerialStatus(status) {
  display.serialStatus.textContent = status;

  if (status === "Connected" || status === "Receiving") {
    display.serialStatus.style.color = "#62d394";
  } else if (status === "Unsupported" || status === "Error") {
    display.serialStatus.style.color = "#ff5d6c";
  } else {
    display.serialStatus.style.color = "#8ba3b7";
  }
}

function updateErrorCode(data) {
  const descentRateDigit = data.descentRate >= 8 && data.descentRate <= 10 ? "0" : "1";
  const gpsDigit = data.gpsStatus === 1 ? "0" : "1";
  const separationDigit = missionStage === "SEPARATION" && data.payloadSeparated === 0 ? "1" : "0";
  const parachuteDigit = data.parachuteStatus === 0 ? "0" : "1";
  const errorCode = `${descentRateDigit}${gpsDigit}${separationDigit}${parachuteDigit}`;

  data.errorCode = errorCode;
  renderFaultIndicators(errorCode);
  return errorCode;
}

function updateMissionStage(data) {
  if (missionSeconds === 0) {
    missionStage = "IDLE";
  } else if (missionSeconds <= 8) {
    missionStage = "ASCENT";
  } else if (data.altitude > 260) {
    missionStage = "DESCENT";
  } else if (data.payloadSeparated === 0) {
    missionStage = "SEPARATION";
  } else if (data.altitude > 20) {
    missionStage = "RECOVERY";
  } else {
    missionStage = "LANDED";
  }

  return missionStage;
}

function renderFaultIndicators(errorCode) {
  const messages = getFaultMessages(errorCode);
  const hasFault = errorCode.includes("1");
  const hasRedFault = errorCode[0] === "1" || errorCode[2] === "1";
  const stateClass = hasRedFault ? "fault" : "warning";

  display.errorCodeValue.textContent = errorCode;
  display.faultMessage.textContent = messages.length > 0 ? messages.join(" | ") : "All systems normal";
  display.errorCodeBox.className = "error-code-box";
  display.faultBadge.className = "badge clear";
  display.faultBadge.textContent = "Nominal";

  if (hasFault) {
    display.errorCodeBox.classList.add(stateClass);
    display.faultBadge.className = `badge ${stateClass}`;
    display.faultBadge.textContent = hasRedFault ? "Fault" : "Warning";
  }

  display.faultList.innerHTML = `
    <li class="${errorCode[0] === "1" ? "fault" : "normal"}"><span>D1</span>${errorCode[0] === "1" ? "Descent rate outside 8-10 m/s" : "Descent rate nominal"}</li>
    <li class="${errorCode[1] === "1" ? "warning" : "normal"}"><span>D2</span>${errorCode[1] === "1" ? "GPS unavailable" : "GPS available"}</li>
    <li class="${errorCode[2] === "1" ? "fault" : "normal"}"><span>D3</span>${getSeparationStatusText(errorCode[2])}</li>
    <li class="${errorCode[3] === "1" ? "warning" : "normal"}"><span>D4</span>${errorCode[3] === "1" ? "Emergency parachute activated" : "Emergency parachute inactive"}</li>
  `;
}

function getFaultMessages(errorCode) {
  const messages = [];

  if (errorCode[0] === "1") {
    messages.push("Descent rate fault");
  }

  if (errorCode[1] === "1") {
    messages.push("GPS unavailable");
  }

  if (errorCode[2] === "1") {
    messages.push("Payload separation failure");
  }

  if (errorCode[3] === "1") {
    messages.push("Emergency parachute activated");
  }

  return messages;
}

function getSeparationStatusText(separationDigit) {
  if (separationDigit === "1") {
    return "Payload separation failure";
  }

  if (missionStage === "SEPARATION" || missionStage === "RECOVERY" || missionStage === "LANDED") {
    return "Payload separation confirmed";
  }

  return "Payload separation not required yet";
}

function trimTelemetryTable() {
  while (display.tableBody.rows.length > 8) {
    display.tableBody.deleteRow(display.tableBody.rows.length - 1);
  }
}

function getPacketStatus(packet) {
  if (packet.voltage < 7.4) {
    return "Low Voltage";
  }

  if (packet.gpsStatus === 0) {
    return "GPS Warning";
  }

  return "Nominal";
}

function getCurrentTimeString() {
  const now = new Date();
  return now.toLocaleTimeString("en-GB", { hour12: false });
}

function formatMissionTime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map(function (value) {
      return String(value).padStart(2, "0");
    })
    .join(":");
}

function formatSignedNumber(value) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
}

function randomNumber(min, max) {
  return Math.random() * (max - min) + min;
}
