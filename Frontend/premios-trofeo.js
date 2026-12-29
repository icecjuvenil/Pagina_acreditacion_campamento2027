import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const imagenTrofeo = document.querySelector(".premios-portada-trofeo");

if (imagenTrofeo) {
    mostrarTrofeo3D(imagenTrofeo);
}

function mostrarTrofeo3D(imagen) {
    let renderer;

    try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
        // Si WebGL no está disponible, queda visible el PNG.
        return;
    }

    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(36, 2 / 3, 0.1, 50);
    camara.position.set(0, 3, 10);
    camara.lookAt(0, 2.2, 0);

    const trofeo = new THREE.Group();
    escena.add(trofeo);

    const oro = new THREE.MeshStandardMaterial({
        color: 0xe4b64f,
        metalness: 0.65,
        roughness: 0.28
    });

    const madera = new THREE.MeshStandardMaterial({
        color: 0x51301e,
        roughness: 0.55
    });

    // Construir la base, el borde dorado y la esfera.
    agregarPieza(new THREE.CylinderGeometry(1, 1.15, 0.45, 64), madera, 0.225);
    agregarPieza(new THREE.CylinderGeometry(0.92, 1, 0.12, 64), oro, 0.51);
    agregarPieza(new THREE.SphereGeometry(0.82, 48, 32), oro, 3.63);

    // Las dos espirales dan volumen al trofeo desde cualquier ángulo.
    for (const desfase of [0, Math.PI]) {
        const puntos = Array.from({ length: 41 }, (_, indice) => {
            const avance = indice / 40;
            const angulo = desfase + avance * Math.PI * 1.35;
            const radio = 0.34 + avance * 0.47;

            return new THREE.Vector3(
                Math.cos(angulo) * radio,
                0.58 + avance * 3.05,
                Math.sin(angulo) * radio
            );
        });

        const curva = new THREE.CatmullRomCurve3(puntos);
        agregarPieza(new THREE.TubeGeometry(curva, 64, 0.12, 12), oro, 0);
    }

    // La luz queda fija mientras gira el trofeo.
    escena.add(new THREE.HemisphereLight(0xfff0ce, 0x51412d, 2.1));

    const luz = new THREE.DirectionalLight(0xffe0a0, 4);
    luz.position.set(4, 6, 5);
    escena.add(luz);

    // Reusar la clase de la imagen para conservar el tamaño y la posición.
    const lienzo = renderer.domElement;
    lienzo.className = imagen.className;
    lienzo.setAttribute("aria-hidden", "true");
    lienzo.style.aspectRatio = "2 / 3";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    imagen.replaceWith(lienzo);

    function ajustarTamano() {
        const { width, height } = lienzo.getBoundingClientRect();
        if (!width || !height) return;

        renderer.setSize(width, height, false);
        camara.aspect = width / height;
        camara.updateProjectionMatrix();
        renderer.render(escena, camara);
    }

    new ResizeObserver(ajustarTamano).observe(lienzo);
    ajustarTamano();

    // Dar una vuelta completa cada nueve segundos.
    const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");

    renderer.setAnimationLoop((tiempo) => {
        trofeo.rotation.y = movimientoReducido.matches
            ? 0
            : (tiempo / 9000) * Math.PI * 2;

        renderer.render(escena, camara);
    });

    function agregarPieza(geometria, material, altura) {
        const pieza = new THREE.Mesh(geometria, material);
        pieza.position.y = altura;
        trofeo.add(pieza);
    }
}