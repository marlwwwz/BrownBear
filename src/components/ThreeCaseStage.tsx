import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getCase3DModelUrl } from '../data/caseAssets';

interface ThreeCaseStageProps {
  caseId?: string;
  caseName: string;
  boxColor: string;
  emblemColor: string;
  emblemLabel: string;
  phase?: 'preview' | 'opening' | 'opened';
  isOpening?: boolean;
  wonRarityColor?: string;
  className?: string;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

function createEmblemTexture(label: string, bgHex: string, fgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle metallic scanlines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let y = 0; y < canvas.height; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Geometric collection crest
  ctx.save();
  ctx.translate(256, 102);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.lineTo(54, -22);
  ctx.lineTo(42, 40);
  ctx.lineTo(0, 60);
  ctx.lineTo(-42, 40);
  ctx.lineTo(-54, -22);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 26px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 16).toUpperCase(), 0, 2);
  ctx.restore();

  // BROWNBEAR embossed plate
  ctx.fillStyle = '#e0533c';
  ctx.font = 'bold 30px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BROWNBEAR', 256, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ThreeCaseStage({
  caseId = '',
  caseName,
  boxColor,
  emblemColor,
  emblemLabel,
  phase,
  isOpening = false,
  wonRarityColor,
  className = '',
}: ThreeCaseStageProps) {
  const resolvedPhase: 'preview' | 'opening' | 'opened' =
    phase ?? (isOpening ? 'opened' : 'preview');

  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<'preview' | 'opening' | 'opened'>(resolvedPhase);
  const phaseStartRef = useRef<number>(performance.now());
  const rarityColorRef = useRef(wonRarityColor || emblemColor);
  const cratePropsRef = useRef({ caseId, boxColor, emblemColor, emblemLabel });
  const triggerRenderRef = useRef<(() => void) | null>(null);

  if (phaseRef.current !== resolvedPhase) {
    phaseRef.current = resolvedPhase;
    phaseStartRef.current = performance.now();
  }
  rarityColorRef.current = wonRarityColor || emblemColor;
  cratePropsRef.current = { caseId, boxColor, emblemColor, emblemLabel };

  const rebuildTextureRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildTextureRef.current?.();
  }, [caseId, boxColor, emblemColor, emblemLabel, caseName]);

  useEffect(() => {
    triggerRenderRef.current?.();
  }, [resolvedPhase, wonRarityColor]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    const scene = new THREE.Scene();

    const previewCamPos = new THREE.Vector3(2.7, 2.05, 3.75);
    const openingCamPos = new THREE.Vector3(1.85, 1.48, 2.58);
    const openedCamPos = new THREE.Vector3(2.25, 1.85, 3.15);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 50);
    camera.position.copy(previewCamPos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3-Point Studio Hangar Lighting
    const hemi = new THREE.HemisphereLight(0xa5d8ff, 0x1e242c, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.25);
    keyLight.position.set(4, 6.5, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x94a3b8, 1.35);
    rimLight.position.set(-4, 3.2, -3.5);
    scene.add(rimLight);

    // Soft Contact Shadow Disc beneath pallet
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, 'rgba(6, 9, 14, 0.78)');
    grad.addColorStop(0.55, 'rgba(6, 9, 14, 0.4)');
    grad.addColorStop(1, 'rgba(6, 9, 14, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    scene.add(contactShadow);

    // Industrial Wooden Hangar Pallet
    const palletGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x5c4733,
      roughness: 0.88,
      metalness: 0.05,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3e2f21,
      roughness: 0.92,
      metalness: 0.04,
    });
    for (let i = -2; i <= 2; i++) {
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(2.72, 0.065, 0.34),
        i % 2 === 0 ? woodMat : darkWoodMat
      );
      plank.position.set(0, 0.135, i * 0.42);
      plank.receiveShadow = true;
      plank.castShadow = true;
      palletGroup.add(plank);
    }
    for (let i = -1; i <= 1; i++) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 2.12), darkWoodMat);
      runner.position.set(i * 1.0, 0.05, 0);
      runner.receiveShadow = true;
      palletGroup.add(runner);
    }
    scene.add(palletGroup);

    // Composite Tactical Weapon Case
    const crateGroup = new THREE.Group();
    crateGroup.position.set(0, 0.17, 0);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(cratePropsRef.current.boxColor),
      roughness: 0.36,
      metalness: 0.44,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.28,
      metalness: 0.88,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.18,
      metalness: 0.94,
    });
    const darkRubberMat = new THREE.MeshStandardMaterial({
      color: 0x0f141c,
      roughness: 0.8,
      metalness: 0.18,
    });

    // Lower hull + tactical base skirt + vertical ribs
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.76, 1.34), bodyMat);
    lowerBody.position.y = 0.38;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    crateGroup.add(lowerBody);

    const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 1.42), darkRubberMat);
    lowerTrim.position.y = 0.05;
    crateGroup.add(lowerTrim);

    // Glowing rarity core + seam LED strip
    const glowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(rarityColorRef.current),
      emissive: new THREE.Color(rarityColorRef.current),
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const innerCore = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 1.18), glowMat);
    innerCore.position.y = 0.75;
    crateGroup.add(innerCore);

    const seamGlow = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.024, 1.36), glowMat);
    seamGlow.position.y = 0.765;
    crateGroup.add(seamGlow);

    // Volumetric Opening Light Cone inside crate
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(rarityColorRef.current),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lightBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.52, 1.9, 24, 1, true), beamMat);
    lightBeam.position.set(0, 1.5, 0);
    crateGroup.add(lightBeam);

    // Floating 3D Spark Particles emitted when opening
    const particleCount = 42;
    const particleGeo = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    const particleOffsets = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 1.45;
      particlePositions[i * 3 + 1] = 0.75 + Math.random() * 1.3;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.95;
      particleOffsets[i] = Math.random() * Math.PI * 2;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color(rarityColorRef.current),
      size: 0.065,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    crateGroup.add(particles);

    // Front emblem plaque with dark frame
    const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.64, 0.04), darkRubberMat);
    plateFrame.position.set(0, 0.42, 0.66);
    crateGroup.add(plateFrame);

    let emblemTex = createEmblemTexture(
      cratePropsRef.current.emblemLabel,
      cratePropsRef.current.boxColor,
      cratePropsRef.current.emblemColor
    );
    const emblemMat = new THREE.MeshStandardMaterial({
      map: emblemTex,
      roughness: 0.32,
      metalness: 0.28,
    });
    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.56), emblemMat);
    frontPlate.position.set(0, 0.42, 0.684);
    crateGroup.add(frontPlate);

    // Side handles & gunmetal steel corner armor brackets
    const handleGeo = new THREE.BoxGeometry(0.11, 0.14, 0.54);
    const leftHandle = new THREE.Mesh(handleGeo, darkRubberMat);
    leftHandle.position.set(-1.06, 0.44, 0);
    const rightHandle = new THREE.Mesh(handleGeo, darkRubberMat);
    rightHandle.position.set(1.06, 0.44, 0);
    crateGroup.add(leftHandle, rightHandle);

    const cornerGeo = new THREE.BoxGeometry(0.16, 0.78, 0.16);
    const capGeo = new THREE.BoxGeometry(0.19, 0.09, 0.19);
    [
      [-0.97, 0.39, -0.61],
      [0.97, 0.39, -0.61],
      [-0.97, 0.39, 0.61],
      [0.97, 0.39, 0.61],
    ].forEach(([cx, cy, cz]) => {
      const bumper = new THREE.Mesh(cornerGeo, steelMat);
      bumper.position.set(cx, cy, cz);
      bumper.castShadow = true;
      const topCap = new THREE.Mesh(capGeo, darkRubberMat);
      topCap.position.set(cx, 0.74, cz);
      crateGroup.add(bumper, topCap);
    });

    // Hinged Lid Group
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.77, -0.68);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.22, 1.38), bodyMat);
    lidMesh.position.set(0, 0.11, 0.68);
    lidMesh.castShadow = true;
    lidPivot.add(lidMesh);

    const lidBevel = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 1.16), steelMat);
    lidBevel.position.set(0, 0.24, 0.68);
    lidPivot.add(lidBevel);

    const lidRib = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.94), darkRubberMat);
    lidRib.position.set(0, 0.28, 0.68);
    lidPivot.add(lidRib);

    // Front Chrome Latches
    const latchGeo = new THREE.BoxGeometry(0.14, 0.22, 0.08);
    const latchL = new THREE.Mesh(latchGeo, chromeMat);
    latchL.position.set(-0.66, -0.02, 1.37);
    const latchR = new THREE.Mesh(latchGeo, chromeMat);
    latchR.position.set(0.66, -0.02, 1.37);
    lidPivot.add(latchL, latchR);

    crateGroup.add(lidPivot);
    scene.add(crateGroup);

    // Optional custom .glb 3D model override configured in /src/data/caseAssets.ts
    const customGlbUrl = cratePropsRef.current.caseId
      ? getCase3DModelUrl(cratePropsRef.current.caseId)
      : null;
    if (customGlbUrl) {
      const loader = new GLTFLoader();
      loader.load(
        customGlbUrl,
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const sizeVec = new THREE.Vector3();
          box.getSize(sizeVec);
          const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z, 0.001);
          const normScale = 2.0 / maxDim;
          model.scale.setScalar(normScale);
          model.position.set(0, 0.02, 0);
          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          lowerBody.visible = false;
          lowerTrim.visible = false;
          lidPivot.visible = false;
          frontPlate.visible = false;
          plateFrame.visible = false;
          leftHandle.visible = false;
          rightHandle.visible = false;
          crateGroup.add(model);
          requestRender();
        },
        undefined,
        () => {
          // Keep procedural PBR 3D crate on load error
        }
      );
    }

    const coreLight = new THREE.PointLight(new THREE.Color(rarityColorRef.current), 0, 7);
    coreLight.position.set(0, 1.15, 0);
    scene.add(coreLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.65, 0);
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.update();

    let userInteracted = false;
    const onControlStart = () => {
      userInteracted = true;
    };
    controls.addEventListener('start', onControlStart);

    rebuildTextureRef.current = () => {
      bodyMat.color.set(cratePropsRef.current.boxColor);
      const nextTex = createEmblemTexture(
        cratePropsRef.current.emblemLabel,
        cratePropsRef.current.boxColor,
        cratePropsRef.current.emblemColor
      );
      emblemMat.map = nextTex;
      emblemMat.needsUpdate = true;
      emblemTex.dispose();
      emblemTex = nextTex;
      requestRender();
    };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lidAngle = 0;
    let lastTime = performance.now();
    const scratchCamTarget = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const curPhase = phaseRef.current;
        const elapsedPhase = (now - phaseStartRef.current) / 1000;

        // Camera cinematic zoom on opening/opened unless user dragged manually
        if (curPhase === 'opening') {
          scratchCamTarget.copy(openingCamPos);
          camera.position.lerp(scratchCamTarget, 1 - Math.exp(-5.2 * dt));
        } else if (curPhase === 'opened') {
          scratchCamTarget.copy(openedCamPos);
          camera.position.lerp(scratchCamTarget, 1 - Math.exp(-3.5 * dt));
        } else if (!userInteracted) {
          scratchCamTarget.copy(previewCamPos);
          camera.position.lerp(scratchCamTarget, 1 - Math.exp(-4.0 * dt));
        }

        // Crate drop/shake impact during Phase 2 ('opening')
        if (curPhase === 'opening') {
          const shakeAmp = Math.max(0.015, 0.085 * Math.exp(-elapsedPhase * 1.4));
          crateGroup.position.x = Math.sin(now * 0.055) * shakeAmp;
          crateGroup.position.y = 0.17 + Math.abs(Math.sin(now * 0.042)) * shakeAmp * 0.7;
          crateGroup.rotation.z = Math.cos(now * 0.048) * shakeAmp * 0.65;
          crateGroup.rotation.y = THREE.MathUtils.damp(crateGroup.rotation.y, 0.14, 5, dt);
        } else if (curPhase === 'opened') {
          crateGroup.position.x = THREE.MathUtils.damp(crateGroup.position.x, 0, 8, dt);
          crateGroup.position.y = THREE.MathUtils.damp(crateGroup.position.y, 0.17, 8, dt);
          crateGroup.rotation.z = THREE.MathUtils.damp(crateGroup.rotation.z, 0, 8, dt);
          crateGroup.rotation.y = THREE.MathUtils.damp(crateGroup.rotation.y, 0.24, 4, dt);
        } else {
          crateGroup.position.x = THREE.MathUtils.damp(crateGroup.position.x, 0, 6, dt);
          crateGroup.position.y = isSoftwareGl
            ? 0.17
            : 0.17 + Math.sin(now * 0.0018) * 0.016;
          crateGroup.rotation.z = THREE.MathUtils.damp(crateGroup.rotation.z, 0, 6, dt);
          crateGroup.rotation.y = THREE.MathUtils.damp(crateGroup.rotation.y, 0, 3.5, dt);
        }

        const targetAngle =
          curPhase === 'opened' ? -Math.PI * 0.46 : curPhase === 'opening' ? -0.09 : 0;
        lidAngle = THREE.MathUtils.damp(lidAngle, targetAngle, 7.5, dt);
        lidPivot.rotation.x = lidAngle;

        const latchTilt = curPhase === 'preview' ? 0 : -0.48;
        latchL.rotation.x = THREE.MathUtils.damp(latchL.rotation.x, latchTilt, 11, dt);
        latchR.rotation.x = THREE.MathUtils.damp(latchR.rotation.x, latchTilt, 11, dt);

        const glowTarget =
          curPhase === 'opened' ? 3.5 : curPhase === 'opening' ? 2.4 : 0.42;
        glowMat.color.set(rarityColorRef.current);
        glowMat.emissive.set(rarityColorRef.current);
        glowMat.emissiveIntensity = THREE.MathUtils.damp(
          glowMat.emissiveIntensity,
          glowTarget,
          6,
          dt
        );
        coreLight.color.set(rarityColorRef.current);
        coreLight.intensity = THREE.MathUtils.damp(
          coreLight.intensity,
          curPhase === 'opened' ? 6.5 : curPhase === 'opening' ? 3.0 : 0,
          6,
          dt
        );

        beamMat.color.set(rarityColorRef.current);
        beamMat.opacity = THREE.MathUtils.damp(
          beamMat.opacity,
          curPhase === 'opened' ? 0.26 : 0,
          5.5,
          dt
        );
        particleMat.color.set(rarityColorRef.current);
        particleMat.opacity = THREE.MathUtils.damp(
          particleMat.opacity,
          curPhase === 'opened' ? 0.85 : 0,
          5.5,
          dt
        );

        if (curPhase === 'opened') {
          const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < particleCount; i++) {
            let y = posAttr.getY(i) + dt * 0.72;
            if (y > 2.25) y = 0.78;
            posAttr.setY(i, y);
            posAttr.setX(
              i,
              posAttr.getX(i) + Math.sin(now * 0.003 + particleOffsets[i]) * dt * 0.14
            );
          }
          posAttr.needsUpdate = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const stillAnimating =
          curPhase === 'opening' ||
          curPhase === 'opened' ||
          Math.abs(lidAngle - targetAngle) > 0.01 ||
          Math.abs(beamMat.opacity) > 0.01 ||
          !isSoftwareGl;

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillAnimating) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    triggerRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderBusy = false;
    };
    const onContextRestored = () => {
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    requestRender();

    const interval = window.setInterval(() => {
      if (phaseRef.current !== 'preview') requestRender();
    }, 120);

    return () => {
      disposed = true;
      triggerRenderRef.current = null;
      window.clearInterval(interval);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      emblemTex.dispose();
      shadowTex.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      lightBeam.geometry.dispose();
      beamMat.dispose();
      (contactShadow.material as THREE.Material).dispose();
      bodyMat.dispose();
      steelMat.dispose();
      chromeMat.dispose();
      darkRubberMat.dispose();
      woodMat.dispose();
      darkWoodMat.dispose();
      glowMat.dispose();
      emblemMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`relative w-full h-[285px] md:h-[355px] overflow-hidden ${className}`}>
      <div
        ref={mountRef}
        data-testid="three-case-canvas"
        data-phase={resolvedPhase}
        className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing"
      />
      {resolvedPhase === 'preview' && (
        <div className="pointer-events-none absolute bottom-2 right-3 z-20 text-[11px] text-slate-300/85 bg-[#14181f]/85 px-2.5 py-1 rounded-[2px] border border-white/10">
          3D-модель кейса · Потяните для вращения
        </div>
      )}
    </div>
  );
}
