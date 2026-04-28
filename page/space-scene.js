// 太空场景主脚本
(function() {
    'use strict';

    // 全局变量
    let scene, camera, renderer, controls;
    let corePlanet, asteroid;
    let stars = [];
    let isScenePaused = false;
    let clickedObject = null;
    let coreRotationSpeed = 0.002;
    let asteroidOrbitSpeed = 0.004; // 是核心自转速度的2倍
    let asteroidOrbitAngle = 0;
    let coreLight, ambientLight;
    let raycaster, mouse;

    // 保存原始材质属性
    let originalCoreEmissive = new THREE.Color(0x553311);
    let originalCoreEmissiveIntensity = 0.6;
    let originalCoreLightIntensity = 3.0;
    let originalAsteroidEmissive = new THREE.Color(0x2a1a10);
    let originalAsteroidEmissiveIntensity = 0.4;

    // 标签数据
    const labels = {
        core: {
            title: "神秘木星核心",
            description: "这是一颗巨大的气态行星核心，参考木星的条纹结构。它以缓慢的速度围绕30度倾斜轴自转，表面的条纹与赤道保持垂直。这颗行星散发着温暖的光芒，照亮了周围的太空环境。"
        },
        asteroid: {
            title: "太空陨石",
            description: "这颗陨石是标准的12面体，完全闭合不漏光。体积约为中央核心的1/9（缩小后的1/3），呈现出深褐色的表面。它以核心自转速度2倍的速度围绕中央核心公转，公转轨迹垂直于核心的自转轴。陨石表面受到核心光照的影响，面向核心的一面明亮，背面则呈现浅褐色。"
        }
    };

    // 初始化场景
    function init() {
        // 创建场景
        scene = new THREE.Scene();

        // 创建相机
        camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        camera.position.set(0, 0, 5);

        // 创建渲染器
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(window.devicePixelRatio);
        document.getElementById('container').appendChild(renderer.domElement);

        // 创建轨道控制器（仅x轴旋转，禁用缩放）
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.enableZoom = false;
        controls.enablePan = false;
        controls.maxPolarAngle = Math.PI / 2; // 限制垂直旋转
        controls.minPolarAngle = Math.PI / 2; // 固定y轴角度，只允许x轴旋转

        // 设置射线检测
        raycaster = new THREE.Raycaster();
        mouse = new THREE.Vector2();

        // 创建光源
        createLights();

        // 创建中央核心
        createCorePlanet();

        // 创建陨石
        createAsteroid();

        // 创建星空背景
        createStarField();

        // 添加事件监听
        addEventListeners();

        // 开始动画循环
        animate();
    }

    // 创建光源
    function createLights() {
        // 环境光（调低，让核心光照更明显）
        ambientLight = new THREE.AmbientLight(0x111122, 0.3);
        scene.add(ambientLight);

        // 中央核心的点光源（模拟核心发光，增强亮度）
        coreLight = new THREE.PointLight(0xffcc88, 3.0, 30);
        coreLight.position.set(0, 0, 0);
        scene.add(coreLight);
    }

    // 创建中央核心（木星样式）
    function createCorePlanet() {
        // 计算球体大小，使其占据屏幕约1/2
        // 使用透视投影计算：size = 2 * distance * tan(fov/2) * (1/2)
        const fov = camera.fov * (Math.PI / 180);
        const distance = camera.position.z;
        const sphereRadius = (distance * Math.tan(fov / 2)) * 0.5;

        // 创建木星样式的纹理
        const texture = createJupiterTexture();

        // 创建球体几何（使用更高分段数以获得更好的视觉效果）
        const geometry = new THREE.SphereGeometry(sphereRadius, 64, 64);

        // 创建材质（增强发光效果）
        const material = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.7,
            metalness: 0.1,
            emissive: 0x553311,
            emissiveIntensity: 0.6,
            emissiveMap: texture
        });

        // 创建网格
        corePlanet = new THREE.Mesh(geometry, material);
        corePlanet.name = 'core';

        // 倾斜30度轴
        corePlanet.rotation.x = Math.PI / 6; // 30度 = π/6 弧度

        scene.add(corePlanet);
    }

    // 创建木星样式纹理
    function createJupiterTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // 填充基础颜色（木星的橙色基调）
        ctx.fillStyle = '#d4a574';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 创建条纹图案（模拟木星的条纹）
        const stripeColors = [
            '#c4956a',  // 浅棕色
            '#e8c4a0',  // 浅橙色
            '#b07a4a',  // 深棕色
            '#d4a574',  // 基础色
            '#a06030',  // 更深的棕色
            '#d4b090'   // 更浅的橙色
        ];

        // 创建水平条纹（这些条纹在球体上会围绕赤道）
        const stripeCount = 12;
        const stripeHeight = canvas.height / stripeCount;

        for (let i = 0; i < stripeCount; i++) {
            const y = i * stripeHeight;
            const color = stripeColors[i % stripeColors.length];
            
            // 绘制条纹
            ctx.fillStyle = color;
            ctx.fillRect(0, y, canvas.width, stripeHeight);

            // 添加一些扰动效果，让条纹看起来更自然
            ctx.globalAlpha = 0.3;
            for (let j = 0; j < 5; j++) {
                const startX = Math.random() * canvas.width;
                const startY = y + Math.random() * stripeHeight;
                const width = Math.random() * 200 + 50;
                const height = Math.random() * 20 + 5;
                
                ctx.fillStyle = stripeColors[(i + 1) % stripeColors.length];
                ctx.fillRect(startX, startY, width, height);
            }
            ctx.globalAlpha = 1.0;
        }

        // 添加一些椭圆斑点（模拟木星的大红斑风格）
        ctx.globalAlpha = 0.6;
        
        // 大红斑风格的斑点
        ctx.fillStyle = '#a04020';
        ctx.beginPath();
        ctx.ellipse(
            canvas.width * 0.3, canvas.height * 0.4,
            80, 40,
            Math.PI / 6, 0, Math.PI * 2
        );
        ctx.fill();

        // 其他一些小斑点
        for (let i = 0; i < 15; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const sizeX = Math.random() * 40 + 10;
            const sizeY = Math.random() * 20 + 5;
            const rotation = Math.random() * Math.PI;
            
            ctx.fillStyle = stripeColors[Math.floor(Math.random() * stripeColors.length)];
            ctx.beginPath();
            ctx.ellipse(x, y, sizeX, sizeY, rotation, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1.0;

        // 添加一些纹理细节
        ctx.globalAlpha = 0.2;
        for (let i = 0; i < 100; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const size = Math.random() * 3;
            
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1.0;

        // 创建纹理
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.needsUpdate = true;

        return texture;
    }

    // 创建陨石（标准12面体，完全闭合）
    function createAsteroid() {
        // 计算陨石大小：当前尺寸的1/3（半径缩小为1/3）
        const coreRadius = corePlanet.geometry.parameters.radius;
        // 原来的陨石是核心体积的1/3，现在要改为目前的1/3
        // 所以最终是核心体积的 1/3 * 1/3 = 1/9
        // 体积比 = (R2/R1)^3 = 1/9 → R2 = R1 * (1/9)^(1/3) ≈ R1 * 0.48
        const asteroidRadius = coreRadius * Math.pow(1/9, 1/3);

        // 创建标准12面体几何（DodecahedronGeometry是完全闭合的多面体）
        // 细分0，保持标准的12面体形状，确保完全闭合
        const geometry = new THREE.DodecahedronGeometry(asteroidRadius, 0);

        // 重新计算法向量以确保正确的光照
        geometry.computeVertexNormals();

        // 创建材质（深褐色，受光照影响，背面有基础颜色）
        // 使用MeshLambertMaterial配合自发光，让背面也有可见的颜色
        const material = new THREE.MeshLambertMaterial({
            color: 0x5c3a21,  // 更深的褐色（不是土黄色）
            emissive: 0x2a1a10,  // 自发光：深褐色，让背面不那么暗
            emissiveIntensity: 0.4
        });

        // 创建陨石网格
        asteroid = new THREE.Mesh(geometry, material);
        asteroid.name = 'asteroid';

        // 计算公转轨道半径（离核心足够远）
        const orbitRadius = coreRadius * 3.0;
        asteroid.position.set(orbitRadius, 0, 0);

        // 让陨石初始朝向核心
        asteroid.lookAt(corePlanet.position);

        scene.add(asteroid);
    }

    // 创建星空背景
    function createStarField() {
        const starCount = 1500;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const sizes = [];
        const colors = [];

        for (let i = 0; i < starCount; i++) {
            // 随机位置（在一个大球体内）
            const radius = 50 + Math.random() * 50;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            
            const x = radius * Math.sin(phi) * Math.cos(theta);
            const y = radius * Math.sin(phi) * Math.sin(theta);
            const z = radius * Math.cos(phi);
            
            positions.push(x, y, z);
            
            // 随机大小（有大有小）
            const size = Math.random() * 2 + 0.5;
            sizes.push(size);
            
            // 随机颜色（白色/淡蓝色/淡黄色）
            const colorChoice = Math.random();
            if (colorChoice < 0.7) {
                colors.push(1.0, 1.0, 1.0);  // 白色
            } else if (colorChoice < 0.9) {
                colors.push(0.8, 0.8, 1.0);  // 淡蓝色
            } else {
                colors.push(1.0, 1.0, 0.8);  // 淡黄色
            }
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        // 创建星形材质
        const material = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 }
            },
            vertexShader: `
                attribute float size;
                attribute vec3 color;
                varying vec3 vColor;
                uniform float time;
                
                void main() {
                    vColor = color;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    
                    // 闪烁效果：基于位置和时间的正弦函数
                    float twinkle = 0.5 + 0.5 * sin(time * 2.0 + position.x * 10.0 + position.y * 10.0 + position.z * 10.0);
                    
                    gl_PointSize = size * (300.0 / -mvPosition.z) * twinkle;
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                
                void main() {
                    // 创建圆形点
                    float distance = length(gl_PointCoord - vec2(0.5, 0.5));
                    if (distance > 0.5) {
                        discard;
                    }
                    
                    // 柔和的边缘
                    float alpha = 1.0 - smoothstep(0.3, 0.5, distance);
                    gl_FragColor = vec4(vColor, alpha);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending
        });

        const starField = new THREE.Points(geometry, material);
        starField.name = 'starField';
        scene.add(starField);
        stars.push(starField);
    }

    // 添加事件监听
    function addEventListeners() {
        // 窗口大小变化
        window.addEventListener('resize', onWindowResize);

        // 鼠标点击事件
        renderer.domElement.addEventListener('click', onMouseClick);

        // 鼠标移动事件
        renderer.domElement.addEventListener('mousemove', onMouseMove);

        // 关闭按钮事件
        document.getElementById('close-btn').addEventListener('click', closeLabel);
    }

    // 窗口大小变化处理
    function onWindowResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }

    // 鼠标移动处理
    function onMouseMove(event) {
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    }

    // 鼠标点击处理
    function onMouseClick(event) {
        // 更新鼠标位置
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        // 更新射线
        raycaster.setFromCamera(mouse, camera);

        // 检测与核心和陨石的交互
        const intersects = raycaster.intersectObjects([corePlanet, asteroid]);

        if (intersects.length > 0) {
            const clickedObject = intersects[0].object;
            handleObjectClick(clickedObject);
        }
    }

    // 处理物体点击
    function handleObjectClick(object) {
        // 如果场景已经暂停，先恢复
        if (isScenePaused) {
            resumeScene();
        }

        // 暂停场景
        isScenePaused = true;
        clickedObject = object;

        // 让物体发光
        makeObjectGlow(object);

        // 显示标签
        showLabel(object.name);
    }

    // 让物体发光（点击哪个哪个发光）
    function makeObjectGlow(object) {
        if (object.name === 'core') {
            // 核心发光效果：大幅增强自发光
            object.material.emissive.set(0x885522);
            object.material.emissiveIntensity = 1.2;
            coreLight.intensity = 5.0;
        } else if (object.name === 'asteroid') {
            // 陨石发光效果：大幅增强自发光
            object.material.emissive.set(0x664422);
            object.material.emissiveIntensity = 0.8;
        }
    }

    // 恢复物体原始材质
    function restoreObjectMaterial(object) {
        if (object.name === 'core') {
            object.material.emissive.copy(originalCoreEmissive);
            object.material.emissiveIntensity = originalCoreEmissiveIntensity;
            coreLight.intensity = originalCoreLightIntensity;
        } else if (object.name === 'asteroid') {
            object.material.emissive.copy(originalAsteroidEmissive);
            object.material.emissiveIntensity = originalAsteroidEmissiveIntensity;
        }
    }

    // 显示标签
    function showLabel(objectName) {
        const label = labels[objectName];
        if (label) {
            document.getElementById('label-title').textContent = label.title;
            document.getElementById('label-description').textContent = label.description;
            document.getElementById('info-label').classList.add('active');
        }
    }

    // 关闭标签
    function closeLabel() {
        document.getElementById('info-label').classList.remove('active');
        
        if (clickedObject) {
            restoreObjectMaterial(clickedObject);
            clickedObject = null;
        }
        
        resumeScene();
    }

    // 恢复场景运动
    function resumeScene() {
        isScenePaused = false;
    }

    // 动画循环
    function animate() {
        requestAnimationFrame(animate);

        // 更新控制器
        controls.update();

        // 如果场景没有暂停，执行动画
        if (!isScenePaused) {
            // 中央核心自转（围绕自身30度倾斜轴）
            if (corePlanet) {
                // 在本地坐标系中旋转（围绕Y轴，但整体已倾斜30度）
                corePlanet.rotation.y += coreRotationSpeed;
            }

            // 陨石公转
            if (asteroid) {
                const coreRadius = corePlanet.geometry.parameters.radius;
                const orbitRadius = coreRadius * 3.0;  // 与createAsteroid中保持一致

                // 更新公转角度
                asteroidOrbitAngle += asteroidOrbitSpeed;

                // 计算新位置（在水平面上公转，垂直于核心自转轴）
                // 核心自转轴是倾斜30度的X轴，我们需要公转轨迹垂直于这个轴
                // 简化处理：在X-Z平面上公转，这样视觉上垂直于核心的倾斜轴
                asteroid.position.x = orbitRadius * Math.cos(asteroidOrbitAngle);
                asteroid.position.z = orbitRadius * Math.sin(asteroidOrbitAngle);
                asteroid.position.y = 0;  // 保持在同一平面

                // 让陨石始终面向核心
                asteroid.lookAt(corePlanet.position);

                // 陨石自身自转
                asteroid.rotation.y += 0.01;
            }
        }

        // 更新星星闪烁效果
        if (stars.length > 0) {
            stars[0].material.uniforms.time.value += 0.01;
        }

        // 渲染场景
        renderer.render(scene, camera);
    }

    // 初始化场景
    window.addEventListener('DOMContentLoaded', init);

})();
