const SERVICE_UUID = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d";
const CMD_CHAR_UUID = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6f";
const CFG_CHAR_UUID = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c70";
const IMU_CHAR_UUID = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c71";

let bleDevice;
let bleServer;
let cmdCharacteristic;
let cfgCharacteristic;
let imuCharacteristic;
let modeCharacteristic;
let colorCharacteristic;
let fwCharacteristic;
let calMatrixChar;
let tapCharacteristic;
let tapTelemetryChar;
let extendedConfigChar;

const connectBtn = document.getElementById('connectBtn');
const statusDiv = document.getElementById('status');

// New Controls
const modeSelect = document.getElementById('mode-select');
const manualColorInput = document.getElementById('color-picker');

const wakeSensSlider = document.getElementById('wake-sens-slider');
const wakeSensVal = document.getElementById('wake-sens-val');
const rippleSpeedSlider = document.getElementById('ripple-speed-slider');
const rippleSpeedVal = document.getElementById('ripple-speed-val');
const rippleColorPicker = document.getElementById('ripple-color');
const dtActionSelect = document.getElementById('dt-action-select');
const gyroSensInput = document.getElementById('gyro-sens');
const gyroSensVal = document.getElementById('gyro-sens-val');

// Sliders
const brightnessInput = document.getElementById('brightness');
const brightnessVal = document.getElementById('brightness-val');
const sensitivityInput = document.getElementById('sensitivity');
const sensitivityVal = document.getElementById('sensitivity-val');
const timeoutInput = document.getElementById('timeout');
const timeoutVal = document.getElementById('timeout-val');

// Connect
connectBtn.addEventListener('click', async () => {
    if (bleDevice && bleDevice.gatt.connected) {
        bleDevice.gatt.disconnect();
        return;
    }
    
    try {
        console.log('Requesting Bluetooth Device...');
        bleDevice = await navigator.bluetooth.requestDevice({
            filters: [{ services: [SERVICE_UUID] }],
            optionalServices: [SERVICE_UUID]
        });

        bleDevice.addEventListener('gattserverdisconnected', onDisconnected);

        console.log('Connecting to GATT Server...');
        statusDiv.textContent = 'Connecting...';
        bleServer = await bleDevice.gatt.connect();

        console.log('Getting Service...');
        const service = await bleServer.getPrimaryService(SERVICE_UUID);

        console.log('Getting Characteristics...');
        cmdCharacteristic = await service.getCharacteristic(CMD_CHAR_UUID);
        cfgCharacteristic = await service.getCharacteristic(CFG_CHAR_UUID);
        imuCharacteristic = await service.getCharacteristic(IMU_CHAR_UUID);
        modeCharacteristic = await service.getCharacteristic("a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c72");
        colorCharacteristic = await service.getCharacteristic("a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c73");
        fwCharacteristic = await service.getCharacteristic("a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c74");
        calMatrixChar = await service.getCharacteristic("a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c75");
        tapCharacteristic = await service.getCharacteristic("a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c76");
        extendedConfigChar = await service.getCharacteristic("a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c77");

        // Read FW version
        try {
            const fwValue = await fwCharacteristic.readValue();
            const decoder = new TextDecoder('utf-8');
            const fwVersion = decoder.decode(fwValue);
            document.getElementById('fw-version').textContent = fwVersion;
        } catch(e) {
            console.log("Could not read FW version");
        }

        // Read initial config
        try {
            const cfgValue = await cfgCharacteristic.readValue();
            const timeoutSec = cfgValue.getUint8(0);
            const brightness = cfgValue.getUint8(1);
            const sensOffset = cfgValue.getUint8(2);
            let gyroSens = 50;
            if (cfgValue.byteLength >= 4) {
                gyroSens = cfgValue.getUint8(3);
            }

            timeoutInput.value = timeoutSec;
            timeoutVal.textContent = timeoutSec;
            brightnessInput.value = brightness;
            brightnessVal.textContent = brightness;
            sensitivityInput.value = sensOffset;
            sensitivityVal.textContent = sensOffset;
            gyroSensInput.value = gyroSens;
            gyroSensVal.textContent = gyroSens;
        } catch (e) {
            console.error("Failed to read initial config", e);
        }
        
        // Read Extended Config
        try {
            const extVal = await extendedConfigChar.readValue();
            const wakeSens = extVal.getUint8(0);
            const ripSpeed = extVal.getFloat32(1, true);
            const rR = extVal.getUint8(5);
            const rG = extVal.getUint8(6);
            const rB = extVal.getUint8(7);
            const dtAction = extVal.getUint8(8);
            
            wakeSensSlider.value = wakeSens;
            wakeSensVal.textContent = wakeSens;
            rippleSpeedSlider.value = ripSpeed.toFixed(1);
            rippleSpeedVal.textContent = ripSpeed.toFixed(1);
            
            const hex = "#" + (1 << 24 | rR << 16 | rG << 8 | rB).toString(16).slice(1);
            rippleColorPicker.value = hex;
            dtActionSelect.value = dtAction;
        } catch(e) {
            console.error("Failed to read extended config", e);
        }

        // Read initial mode and color
        const modeValue = await modeCharacteristic.readValue();
        modeSelect.value = modeValue.getUint8(0);

        const colorValue = await colorCharacteristic.readValue();
        const r = colorValue.getUint8(0);
        const g = colorValue.getUint8(1);
        const b = colorValue.getUint8(2);
        // Convert to hex for color picker
        const hex = "#" + (1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1);
        manualColorInput.value = hex;

        // Read Calibration Matrix
        try {
            const calData = await calMatrixChar.readValue();
            let m = new Float32Array(9);
            for (let i = 0; i < 9; i++) {
                m[i] = calData.getFloat32(i * 4, true); // Little endian
            }
            window.currentCalMatrix = m;
        } catch(e) {
            console.error("Failed to read cal matrix", e);
        }

        // Start IMU notifications
        await imuCharacteristic.startNotifications();
        imuCharacteristic.addEventListener('characteristicvaluechanged', handleIMUData);

        await tapCharacteristic.startNotifications();
        tapCharacteristic.addEventListener('characteristicvaluechanged', handleTapData);

        statusDiv.textContent = 'Connected to MapSphere';
        connectBtn.textContent = 'Disconnect';

    } catch (error) {
        console.error('Argh! ' + error);
        statusDiv.textContent = 'Connection failed: ' + error;
    }
});

function onDisconnected() {
    statusDiv.textContent = 'Disconnected';
    connectBtn.textContent = 'Connect BLE';
}

// Config Updates
async function updateConfig() {
    if (!cfgCharacteristic) return;
    
    const timeout = parseInt(timeoutInput.value);
    const brightness = parseInt(brightnessInput.value);
    const sensitivity = parseInt(sensitivityInput.value);
    const gyroSens = parseInt(gyroSensInput.value);
    
    timeoutVal.textContent = timeout;
    brightnessVal.textContent = brightness;
    sensitivityVal.textContent = sensitivity;
    gyroSensVal.textContent = gyroSens;
    
    const data = new Uint8Array([timeout, brightness, sensitivity, gyroSens]);
    try {
        await cfgCharacteristic.writeValue(data);
    } catch (e) {
        console.error("Failed to write config", e);
    }
}

modeSelect.addEventListener('change', async () => {
    if (!modeCharacteristic) return;
    const mode = parseInt(modeSelect.value);
    try {
        await modeCharacteristic.writeValue(new Uint8Array([mode]));
    } catch (e) {
        console.error("Failed to write mode", e);
    }
});

manualColorInput.addEventListener('change', async (e) => {
    if (!colorCharacteristic) return;
    const hex = e.target.value;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    try {
        await colorCharacteristic.writeValue(new Uint8Array([r, g, b]));
        // Auto-switch to solid color mode when color is picked
        if (modeSelect.value != "1") {
            modeSelect.value = "1";
            modeSelect.dispatchEvent(new Event('change'));
        }
    } catch (err) {
        console.error("Failed to write color", err);
    }
});

timeoutInput.addEventListener('change', updateConfig);
brightnessInput.addEventListener('change', updateConfig);
sensitivityInput.addEventListener('change', updateConfig);
gyroSensInput.addEventListener('change', updateConfig);

// --- Extended Config UI Handlers ---
function sendExtendedConfig() {
    if (!extendedConfigChar) return;
    
    let buffer = new ArrayBuffer(9);
    let view = new DataView(buffer);
    
    let wakeSens = parseInt(wakeSensSlider.value);
    let ripSpeed = parseFloat(rippleSpeedSlider.value);
    let hex = rippleColorPicker.value;
    let rR = parseInt(hex.substring(1,3), 16);
    let rG = parseInt(hex.substring(3,5), 16);
    let rB = parseInt(hex.substring(5,7), 16);
    let dtAction = parseInt(dtActionSelect.value);
    
    view.setUint8(0, wakeSens);
    view.setFloat32(1, ripSpeed, true);
    view.setUint8(5, rR);
    view.setUint8(6, rG);
    view.setUint8(7, rB);
    view.setUint8(8, dtAction);
    
    extendedConfigChar.writeValue(buffer).catch(console.error);
}

wakeSensSlider.addEventListener('input', (e) => wakeSensVal.textContent = e.target.value);
wakeSensSlider.addEventListener('change', sendExtendedConfig);

rippleSpeedSlider.addEventListener('input', (e) => rippleSpeedVal.textContent = parseFloat(e.target.value).toFixed(1));
rippleSpeedSlider.addEventListener('change', sendExtendedConfig);

rippleColorPicker.addEventListener('change', sendExtendedConfig);
dtActionSelect.addEventListener('change', sendExtendedConfig);

// --- Command Buttons ---
document.querySelectorAll('.actions button').forEach(btn => {
    btn.addEventListener('click', async (e) => {
        if (!cmdCharacteristic) return;
        const cmd = parseInt(e.target.dataset.cmd);
        const data = new Uint8Array([cmd]);
        try {
            await cmdCharacteristic.writeValue(data);
        } catch (err) {
            console.error("Failed to send command", err);
        }
    });
});

// --- Three.js 3D Setup ---
const container = document.getElementById('viewer-container');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.z = 5;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(container.clientWidth, container.clientHeight);
container.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x333344, 0.65);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
dirLight.position.set(10, 15, 12);
scene.add(dirLight);
const fillLight = new THREE.DirectionalLight(0xffffff, 0.45);
fillLight.position.set(-10, -8, -10);
scene.add(fillLight);

let currentModelRadius = 50.0;

// Auto-fit camera to object
function fitCameraToObject(camera, object, offset = 1.25) {
    object.updateMatrixWorld(true);
    const boundingBox = new THREE.Box3();
    boundingBox.setFromObject(object);
    const center = boundingBox.getCenter(new THREE.Vector3());
    const size = boundingBox.getSize(new THREE.Vector3());
    
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim <= 0) return;
    currentModelRadius = maxDim / 2.0;

    const fov = camera.fov * (Math.PI / 180);
    let cameraZ = Math.abs((maxDim / 2) / Math.tan(fov / 2));
    
    cameraZ *= offset;
    
    camera.position.set(center.x, center.y, center.z + cameraZ);
    
    const minZ = boundingBox.min.z;
    const cameraToFarEdge = (minZ < 0) ? -minZ + cameraZ : cameraZ - minZ;
    camera.near = Math.max(0.1, cameraZ / 100);
    camera.far = Math.max(100, cameraToFarEdge * 4);
    camera.updateProjectionMatrix();
    camera.lookAt(center);
}

// --- Calibration Wizard Logic ---
let isCalibrating = false;
let calibrationStep = 0;
let shellGeometry = null;
let calVectors = [];
let vectorBuffer = [];
let steadyFrames = 0;
const STEADY_THRESHOLD = 0.25; // Loosened from 0.05 to 0.25 to account for human hand jitter
const FRAMES_REQUIRED = 30; // ~2 seconds at 15Hz
let calibrationPingInterval = null;

const startCalBtn = document.getElementById('start-cal-btn');
const cancelCalBtn = document.getElementById('cancel-cal-btn');
const calWizardUi = document.getElementById('cal-wizard-ui');
const calStepText = document.getElementById('cal-step-text');

startCalBtn.addEventListener('click', () => {
    isCalibrating = true;
    calibrationStep = 1;
    calVectors = [];
    vectorBuffer = [];
    steadyFrames = 0;
    startCalBtn.classList.add('hidden');
    calWizardUi.classList.remove('hidden');
    updateCalibrationUI();
    loadSTLIntoTarget('./CoreAssembly.stl', false);
    
    // Start ping to prevent sleep during calibration
    if (calibrationPingInterval) clearInterval(calibrationPingInterval);
    calibrationPingInterval = setInterval(async () => {
        if (!isCalibrating || !cmdCharacteristic) return;
        try {
            await cmdCharacteristic.writeValue(new Uint8Array([0x05])); // Ping
        } catch(e) {}
    }, 5000);
});

cancelCalBtn.addEventListener('click', endCalibration);

function endCalibration() {
    isCalibrating = false;
    calibrationStep = 0;
    calWizardUi.classList.add('hidden');
    startCalBtn.classList.remove('hidden');
    if (shellGeometry) {
        applyGeometryToTarget(shellGeometry, true);
    } else {
        loadSTLIntoTarget('./webAppSphere.stl', true);
    }
    if (calibrationPingInterval) {
        clearInterval(calibrationPingInterval);
        calibrationPingInterval = null;
    }
}

function updateCalibrationUI() {
    if (calibrationStep === 1) {
        calStepText.textContent = "Step 1: Point the North Pole UP to the ceiling and hold steady for 2s";
    } else if (calibrationStep === 2) {
        calStepText.textContent = "Step 2: Point the Loop A Equator (+X) UP to the ceiling and hold steady";
    } else if (calibrationStep === 3) {
        calStepText.textContent = "Step 3: Point the Loop B Equator (+Z) UP to the ceiling and hold steady";
    } else if (calibrationStep === 4) {
        calStepText.textContent = "Calibration Complete! Calculating matrix & saving to MCU...";
        finishCalibrationMath();
    }
}

async function finishCalibrationMath() {
    // We have 3 vectors: calY (North), calX (EqX), calZ (EqZ)
    // We must apply Gram-Schmidt to ensure they are perfectly orthogonal
    let vY = calVectors[0]; // Primary axis
    let vX = calVectors[1];
    let vZ = calVectors[2];
    
    // dot product helper
    const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    // normalize helper
    const norm = (v) => {
        let m = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
        return [v[0]/m, v[1]/m, v[2]/m];
    };
    
    // vY is already normalized, it's our anchor.
    // vX_ortho = vX - dot(vX, vY)*vY
    let dotXY = dot(vX, vY);
    let vX_ortho = norm([
        vX[0] - dotXY*vY[0],
        vX[1] - dotXY*vY[1],
        vX[2] - dotXY*vY[2]
    ]);
    
    // Ensure perfect right-handed orthogonality: vZ = vX cross vY
    let vZ_ortho = norm([
        vX_ortho[1]*vY[2] - vX_ortho[2]*vY[1],
        vX_ortho[2]*vY[0] - vX_ortho[0]*vY[2],
        vX_ortho[0]*vY[1] - vX_ortho[1]*vY[0]
    ]);

    // Verify orientation against Step 3's measured +Z vector while keeping det = +1
    if (vZ && dot(vZ_ortho, vZ) < 0) {
        vX_ortho = [-vX_ortho[0], -vX_ortho[1], -vX_ortho[2]];
        vZ_ortho = [-vZ_ortho[0], -vZ_ortho[1], -vZ_ortho[2]];
    }
    
    // Construct the 9 floats
    let buffer = new ArrayBuffer(36);
    let view = new DataView(buffer);
    
    // Matrix is stored in C++ as: calMatrix[0]=calX, calMatrix[1]=calY, calMatrix[2]=calZ
    [...vX_ortho, ...vY, ...vZ_ortho].forEach((val, i) => {
        view.setFloat32(i * 4, val, true); // Little endian for ARM
    });
    
    if (calMatrixChar) {
        try {
            await calMatrixChar.writeValue(buffer);
            window.currentCalMatrix = new Float32Array(buffer); // Store locally for visualizer
            calStepText.textContent = "Saved to Hardware!";
        } catch(e) {
            console.error("Failed to save matrix", e);
            calStepText.textContent = "Error saving. Check console.";
        }
    }
    
    setTimeout(endCalibration, 3000);
}

// Load default STL model
const imuPivot = new THREE.Group();
scene.add(imuPivot);

let targetObject = new THREE.Group();
// Convert Z-up (STL) to Y-up (Three.js)
targetObject.rotation.x = -Math.PI / 2;
imuPivot.add(targetObject);

// Ripple & 6-DOF orientation state (must be declared before STL load & animate() run)
let activeRipples = [];
let targetOrientationQuat = new THREE.Quaternion();
let latestSensorQuat = new THREE.Quaternion();
let yawOffsetQuat = new THREE.Quaternion();
let hasOrientationUpdate = false;

const recenterViewBtn = document.getElementById('recenter-view-btn');
if (recenterViewBtn) {
    recenterViewBtn.addEventListener('click', () => {
        // Zero out horizontal yaw around world +Y while keeping pitch & roll locked to gravity
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(latestSensorQuat);
        const horizLen = Math.hypot(fwd.x, fwd.z);
        if (horizLen > 0.05) {
            const yaw = Math.atan2(fwd.x, fwd.z);
            yawOffsetQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
            targetOrientationQuat.copy(yawOffsetQuat).multiply(latestSensorQuat);
            hasOrientationUpdate = true;
        }
    });
}

function applyGeometryToTarget(geometry, isShell) {
    geometry.computeVertexNormals();
    geometry.center();
    
    if (isShell) shellGeometry = geometry;
    
    const material = new THREE.MeshStandardMaterial({ 
        color: isShell ? 0xcd7f32 : 0xaaaaaa, 
        roughness: 0.45, 
        metalness: 0.45,
        wireframe: false
    });
    
    // Clear old meshes and ripples
    while(targetObject.children.length > 0){ 
        targetObject.remove(targetObject.children[0]); 
    }
    for (let i = activeRipples.length - 1; i >= 0; i--) {
        imuPivot.remove(activeRipples[i].mesh);
        activeRipples[i].mesh.geometry.dispose();
        activeRipples[i].mesh.material.dispose();
    }
    activeRipples.length = 0;
    
    const mesh = new THREE.Mesh(geometry, material);
    targetObject.add(mesh);
    
    fitCameraToObject(camera, imuPivot);
}

function loadSTLIntoTarget(path, isShell) {
    const loader = new THREE.STLLoader();
    loader.load(path, function (geometry) {
        applyGeometryToTarget(geometry, isShell);
    }, undefined, function (error) {
        console.error("Failed to load " + path, error);
        if (isShell && path === './webAppSphere.stl') {
            const fallbackGeo = new THREE.SphereGeometry(1.5, 32, 32);
            applyGeometryToTarget(fallbackGeo, true);
        }
    });
}

// Initial load
loadSTLIntoTarget('./webAppSphere.stl', true);

const stlUpload = document.getElementById('stl-upload');
stlUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(event) {
        const contents = event.target.result;
        const loader = new THREE.STLLoader();
        const geometry = loader.parse(contents);
        
        geometry.computeVertexNormals();
        geometry.center();
        
        // Clear old meshes and ripples
        while(targetObject.children.length > 0){ 
            targetObject.remove(targetObject.children[0]); 
        }
        
        const material = new THREE.MeshStandardMaterial({ color: 0xcd7f32, roughness: 0.45, metalness: 0.45 });
        const mesh = new THREE.Mesh(geometry, material);
        targetObject.add(mesh);
        
        fitCameraToObject(camera, imuPivot);
    };
    reader.readAsArrayBuffer(file);
});

function animate() {
    requestAnimationFrame(animate);

    // Smoothly track latest 6-DOF orientation at display refresh rate (60 FPS)
    if (hasOrientationUpdate) {
        imuPivot.quaternion.slerp(targetOrientationQuat, 0.35);
    }
    
    // Expand and fade active ripples
    for (let i = activeRipples.length - 1; i >= 0; i--) {
        let ripple = activeRipples[i];
        ripple.scale += 0.08;
        ripple.opacity -= 0.025;
        
        ripple.mesh.scale.set(ripple.scale, ripple.scale, ripple.scale);
        ripple.mesh.material.opacity = ripple.opacity;
        
        if (ripple.opacity <= 0) {
            imuPivot.remove(ripple.mesh);
            ripple.mesh.geometry.dispose();
            ripple.mesh.material.dispose();
            activeRipples.splice(i, 1);
        }
    }
    
    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
});

// IMU Handling
// 20-byte packet: [0..11] float32 gx, gy, gz (raw IMU g) + [12..19] int16 qw, qx, qy, qz (6-DOF fusion)
// 12-byte fallback: [0..11] float32 gx, gy, gz (tilt-only)
function handleIMUData(event) {
    const value = event.target.value;
    if (value.byteLength < 12) return;

    const gx = value.getFloat32(0, true);
    const gy = value.getFloat32(4, true);
    const gz = value.getFloat32(8, true);

    if (value.byteLength >= 20) {
        const qw = value.getInt16(12, true) / 32767.0;
        const qx = value.getInt16(14, true) / 32767.0;
        const qy = value.getInt16(16, true) / 32767.0;
        const qz = value.getInt16(18, true) / 32767.0;

        if ((qw*qw + qx*qx + qy*qy + qz*qz) > 0.01) {
            latestSensorQuat.set(qx, qy, qz, qw).normalize();
            targetOrientationQuat.copy(yawOffsetQuat).multiply(latestSensorQuat);
            hasOrientationUpdate = true;
        }
    } else {
        // Legacy 12-byte tilt-only fallback (accelerometer proper acceleration points UP)
        let mgx = gx, mgy = gy, mgz = gz;
        if (window.currentCalMatrix) {
            let m = window.currentCalMatrix;
            mgx = gx * m[0] + gy * m[1] + gz * m[2];
            mgy = gx * m[3] + gy * m[4] + gz * m[5];
            mgz = gx * m[6] + gy * m[7] + gz * m[8];
        }
        let bodyUp = new THREE.Vector3(mgx, mgy, mgz);
        if (bodyUp.lengthSq() > 0.001) {
            bodyUp.normalize();
            let worldUp = new THREE.Vector3(0, 1, 0);
            latestSensorQuat.setFromUnitVectors(bodyUp, worldUp);
            targetOrientationQuat.copy(yawOffsetQuat).multiply(latestSensorQuat);
            hasOrientationUpdate = true;
        }
    }
    
    // Calibration State Machine
    if (isCalibrating && calibrationStep >= 1 && calibrationStep <= 3) {
        vectorBuffer.push([gx, gy, gz]);
        if (vectorBuffer.length > 5) vectorBuffer.shift();
        
        if (vectorBuffer.length === 5) {
            let dx = Math.max(...vectorBuffer.map(v => v[0])) - Math.min(...vectorBuffer.map(v => v[0]));
            let dy = Math.max(...vectorBuffer.map(v => v[1])) - Math.min(...vectorBuffer.map(v => v[1]));
            let dz = Math.max(...vectorBuffer.map(v => v[2])) - Math.min(...vectorBuffer.map(v => v[2]));
            
            if (dx < STEADY_THRESHOLD && dy < STEADY_THRESHOLD && dz < STEADY_THRESHOLD) {
                steadyFrames++;
                calStepText.textContent = `Hold steady... (${Math.floor((steadyFrames/FRAMES_REQUIRED)*100)}%)`;
                
                if (steadyFrames >= FRAMES_REQUIRED) {
                    let avgX = vectorBuffer.reduce((a,b) => a + b[0], 0) / 5.0;
                    let avgY = vectorBuffer.reduce((a,b) => a + b[1], 0) / 5.0;
                    let avgZ = vectorBuffer.reduce((a,b) => a + b[2], 0) / 5.0;
                    let mag = Math.sqrt(avgX*avgX + avgY*avgY + avgZ*avgZ);
                    
                    calVectors.push([avgX/mag, avgY/mag, avgZ/mag]);
                    
                    calibrationStep++;
                    steadyFrames = 0;
                    vectorBuffer = [];
                    updateCalibrationUI();
                }
            } else {
                steadyFrames = 0;
                updateCalibrationUI(); // Reset instruction text
            }
        }
    }
}

// Ripple Visualization
function handleTapData(event) {
    const value = event.target.value;
    const tx = value.getFloat32(0, true);
    const ty = value.getFloat32(4, true);
    const tz = value.getFloat32(8, true);

    if (Math.abs(tx) < 0.001 && Math.abs(ty) < 0.001 && Math.abs(tz) < 0.001) return; // Ignore zero init

    // MCU shell radius is 10.0; scale dynamically to the loaded STL's actual radius
    const scale = currentModelRadius / 10.0;
    const innerR = currentModelRadius * 0.08;
    const outerR = currentModelRadius * 0.13;
    
    const geometry = new THREE.RingGeometry(innerR, outerR, 32);
    const material = new THREE.MeshBasicMaterial({ color: 0xffcc00, side: THREE.DoubleSide, transparent: true, opacity: 1.0 });
    const rippleMesh = new THREE.Mesh(geometry, material);
    
    // Place on the sphere surface in imuPivot's Y-up shell frame (+X=LoopA, +Y=North, +Z=LoopB)
    rippleMesh.position.set(tx * scale, ty * scale, tz * scale);
    // Orient outward from origin
    rippleMesh.lookAt(new THREE.Vector3(tx * scale * 2, ty * scale * 2, tz * scale * 2));
    
    // Attach to imuPivot so it turns with the 3D shell
    imuPivot.add(rippleMesh);
    
    activeRipples.push({ mesh: rippleMesh, scale: 1.0, opacity: 1.0 });
}
