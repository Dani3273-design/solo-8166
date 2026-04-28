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

    // 核心自转轴方向（倾斜30度后的Y轴）
    // rotation.x = π/6 (30度) 后的Y轴方向：(0, cosπ/6, sinπ/6) = (0, √3/2, 0.5)
    const coreAxisDirection = new THREE.Vector3(0, Math.cos(Math.PI/6), Math.sin(Math.PI/6)).normalize();

    // 保存原始材质属性
    let originalCoreEmissive = new THREE.Color(0xaa6633);
    let originalCoreEmissiveIntensity = 2.0;
    let originalCoreLightIntensity = 3.0;
    let originalAsteroidEmissive = new THREE.Color(0x4a3525);
    let originalAsteroidEmissiveIntensity = 0.3;

    // 标签数据
    const labels = {
        core: {
            title: "神秘木星核心",
            description: "这是一颗巨大的气态行星核心，参考木星的条纹结构。它以缓慢的速度围绕30度倾斜轴自转，表面的条纹与赤道保持垂直。这颗行星散发着温暖的光芒，照亮了周围的太空环境。"
        },
        asteroid: {
            title: "太空陨石",
            description: "这颗陨石是标准的12面体（十二面体），添加了轻微的非对称变形（0.97-1.03倍），完全闭合不漏光。它是完全闭合的柏拉图立体，不会漏光。体积约为中央核心的1/27（半径为核心的1/3），呈现出深褐色的表面。它以核心自转速度2倍的速度围绕中央核心公转，公转轨迹严格垂直于核心的自转轴。陨石表面受到核心光照的影响，面向核心的一面明亮，背面则呈现较浅的深褐色。"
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
        // 环境光（调低，让核心光照成为主要光源）
        ambientLight = new THREE.AmbientLight(0x111122, 0.1);
        scene.add(ambientLight);

        // 中央核心的主点光源（照亮陨石，亮度适中）
        coreLight = new THREE.PointLight(0xffddaa, 3.0, 25);
        coreLight.position.set(0, 0, 0);
        scene.add(coreLight);

        // 添加额外的点光源（用于核心自发光效果）
        const light1 = new THREE.PointLight(0xffcc88, 2.0, 15);
        light1.position.set(0, 0, 0);
        scene.add(light1);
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

        // 创建材质（大幅增强发光效果，确保核心亮度 >= 陨石亮面）
        const material = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.4,
            metalness: 0.0,
            emissive: 0xaa6633,  // 更亮的橙色自发光
            emissiveIntensity: 2.0,  // 大幅增强自发光强度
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

    // 创建陨石（12面体，非对称，但完全闭合）
    function createAsteroid() {
        // 计算陨石大小：核心体积的1/27（半径为核心的1/3）
        const coreRadius = corePlanet.geometry.parameters.radius;
        const asteroidRadius = coreRadius / 3;

        // 创建标准12面体（DodecahedronGeometry，细分0）
        // 12面体是完全闭合的柏拉图立体，不会漏光
        // 细分0 = 标准12面体，正好12个五边形面
        const geometry = new THREE.DodecahedronGeometry(asteroidRadius, 0);

        // 添加轻微的非对称变形（不破坏闭合性）
        // 变形幅度非常小：0.97-1.03倍，确保几何体完全闭合
        const positions = geometry.attributes.position.array;
        const vertexCount = positions.length / 3;
        const seed = 42;
        
        for (let i = 0; i < vertexCount; i++) {
            const x = positions[i * 3];
            const y = positions[i * 3 + 1];
            const z = positions[i * 3 + 2];
            
            const originalRadius = Math.sqrt(x*x + y*y + z*z);
            
            // 极轻微变形：0.97 - 1.03 倍
            // 确保几何体完全闭合，不会漏光
            const pseudoRandom = Math.sin(i * 123.456 + seed) * 0.5 + 0.5;
            const distortion = 0.97 + pseudoRandom * 0.06;
            
            const newRadius = originalRadius * distortion;
            const scale = newRadius / originalRadius;
            
            positions[i * 3] *= scale;
            positions[i * 3 + 1] *= scale;
            positions[i * 3 + 2] *= scale;
        }
        
        // 重新计算法向量，确保光照正确
        geometry.computeVertexNormals();

        // 创建材质（深褐色，与核心亮度匹配）
        // 使用LambertMaterial，光照计算更简单，更易控制亮度
        const material = new THREE.MeshLambertMaterial({
            color: 0x6b5545,  // 中等深度的褐色（与核心亮度匹配）
            emissive: 0x4a3525,  // 自发光：中等深度的褐色
            emissiveIntensity: 0.3,  // 自发光强度适中
            side: THREE.FrontSide  // 只渲染正面，12面体是完全闭合的
        });

        // 创建陨石网格
        asteroid = new THREE.Mesh(geometry, material);
        asteroid.name = 'asteroid';

        // 计算公转轨道半径
        // 让陨石在镜头前最多占1/3屏幕
        const orbitRadius = coreRadius * 1.8;
        
        // 初始位置将在动画循环中设置到正确的公转平面上
        asteroid.position.set(orbitRadius, 0, 0);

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
                const orbitRadius = coreRadius * 1.8;  // 轨道半径

                // 更新公转角度
                asteroidOrbitAngle += asteroidOrbitSpeed;

                // 核心自转轴方向：倾斜30度后的Y轴
                // axis = (0, cosπ/6, sinπ/6) = (0, √3/2, 0.5)
                // 公转平面需要垂直于这个自转轴
                
                // 定义公转平面上的两个正交单位向量u和v
                // u = (1, 0, 0) - 正交于axis（因为axis.x=0）
                // v = cross(axis, u) = (0, 0.5, -√3/2)
                
                const cosTheta = Math.cos(asteroidOrbitAngle);
                const sinTheta = Math.sin(asteroidOrbitAngle);
                
                // 计算位置：orbitRadius * (cosθ * u + sinθ * v)
                // u = (1, 0, 0), v = (0, 0.5, -√3/2)
                const x = orbitRadius * (cosTheta * 1 + sinTheta * 0);
                const y = orbitRadius * (cosTheta * 0 + sinTheta * 0.5);
                const z = orbitRadius * (cosTheta * 0 + sinTheta * (-Math.sqrt(3)/2));
                
                asteroid.position.set(x, y, z);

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
