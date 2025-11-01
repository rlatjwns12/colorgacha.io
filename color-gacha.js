// 게임 상태 관리
class GameState {
    constructor() {
        this.brushes = 5000; // 기본 시작 붓 증가
        this.inventory = [];
        this.maxInventorySize = 10;
        this.incomeRate = 0;
        this.lastSaveTime = Date.now();
        this.totalPulls = 0;
        this.gachaAnimation = false;

        this.initializeColorData();
        this.initializeFusionData();
        this.initializeEventListeners();
        this.startIncomeGeneration();

        // 테스트용 Mythic 색깔 추가
        const testMythicColor = {
            id: Date.now() + Math.random(),
            rarity: 'mythic',
            name: '갤럭시',
            hex: 'linear-gradient(45deg, #434343, #000000)',
            incomePerSecond: 5000, // 5K 붓/초로 업데이트
            sellPrice: 50000
        };
        this.inventory.push(testMythicColor);
        this.calculateIncomeRate();

        this.updateUI();
    }

    // 숫자 포맷팅 함수 (K, M, B, T 단위)
    formatNumber(num) {
        if (num < 1000) return num.toString();
        if (num < 1000000) return (num / 1000).toFixed(1) + 'K';
        if (num < 1000000000) return (num / 1000000).toFixed(1) + 'M';
        if (num < 1000000000000) return (num / 1000000000).toFixed(1) + 'B';
        return (num / 1000000000000).toFixed(1) + 'T';
    }

    initializeColorData() {
        this.colorRarities = {
            common: {
                name: 'COMMON',
                probability: 75,
                incomePerSecond: 1, // 1 붓/초
                sellPrice: 10,
                colors: [
                    { name: '빨강', hex: '#e74c3c' },
                    { name: '파랑', hex: '#3498db' },
                    { name: '노랑', hex: '#f1c40f' },
                    { name: '초록', hex: '#27ae60' },
                    { name: '보라', hex: '#9b59b6' },
                    { name: '주황', hex: '#e67e22' }
                ]
            },
            rare: {
                name: 'RARE',
                probability: 18,
                incomePerSecond: 5, // 5 붓/초
                sellPrice: 50,
                colors: [
                    { name: '분홍', hex: '#ff69b4' },
                    { name: '청록', hex: '#1abc9c' },
                    { name: '라임', hex: '#7fb069' },
                    { name: '마젠타', hex: '#e91e63' },
                    { name: '갈색', hex: '#8d6e63' },
                    { name: '회색', hex: '#95a5a6' }
                ]
            },
            superRare: {
                name: 'SUPER RARE',
                probability: 5,
                incomePerSecond: 50, // 50 붓/초
                sellPrice: 500,
                colors: [
                    { name: '금색', hex: '#ffd700' },
                    { name: '은색', hex: '#c0c0c0' },
                    { name: '코발트', hex: '#0047ab' },
                    { name: '진홍', hex: '#dc143c' },
                    { name: '에메랄드', hex: '#50c878' },
                    { name: '사파이어', hex: '#0f52ba' }
                ]
            },
            epic: {
                name: 'EPIC',
                probability: 1.5,
                incomePerSecond: 150, // 150 붓/초
                sellPrice: 1500,
                colors: [
                    { name: '무지개', hex: 'linear-gradient(45deg, #ff0000, #ff8000, #ffff00, #00ff00, #0000ff, #8000ff)' },
                    { name: '네온그린', hex: '#39ff14' },
                    { name: '로얄블루', hex: '#4169e1' },
                    { name: '크림슨', hex: '#dc143c' },
                    { name: '플래티넘', hex: '#e5e4e2' }
                ]
            },
            legendary: {
                name: 'LEGENDARY',
                probability: 0.4,
                incomePerSecond: 1000, // 1K 붓/초
                sellPrice: 10000,
                colors: [
                    { name: '다이아몬드', hex: 'linear-gradient(45deg, #b9f2ff, #66d9ef)' },
                    { name: '오팔', hex: 'linear-gradient(45deg, #ff6b9d, #c44569)' },
                    { name: '홀로그램', hex: 'linear-gradient(45deg, #667eea, #764ba2)' },
                    { name: '오로라', hex: 'linear-gradient(45deg, #84fab0, #8fd3f4)' }
                ]
            },
            mythic: {
                name: 'MYTHIC',
                probability: 0.1,
                incomePerSecond: 5000, // 5K 붓/초
                sellPrice: 50000,
                colors: [
                    { name: '갤럭시', hex: 'linear-gradient(45deg, #434343, #000000)' },
                    { name: '프리즘', hex: 'linear-gradient(45deg, #ff9a9e, #fecfef, #fecfef)' },
                    { name: '보이드', hex: 'linear-gradient(45deg, #000000, #434343)' },
                    { name: '인피니티', hex: 'linear-gradient(45deg, #667eea, #764ba2, #f093fb)' }
                ]
            },
            divine: {
                name: 'DIVINE',
                probability: 0.05,
                incomePerSecond: 25000, // 25K 붓/초
                sellPrice: 250000,
                colors: [
                    { name: '천상', hex: 'linear-gradient(45deg, #ffd700, #ffed4e, #fff59d)' },
                    { name: '신광', hex: 'linear-gradient(45deg, #fff8e1, #ffecb3, #ffd54f)' },
                    { name: '성스러운빛', hex: 'linear-gradient(45deg, #ffeb3b, #ffc107, #ff9800)' },
                    { name: '천계', hex: 'linear-gradient(45deg, #e3f2fd, #90caf9, #42a5f5)' }
                ]
            }
        };

        this.gachaCosts = {
            basic: 100,
            advanced: 500,
            premium: 2500,
            mega: 10000,
            ultra: 50000,
            supreme: 250000
        };

        this.gachaMultipliers = {
            basic: { rare: 1.0, superRare: 1.0, epic: 1.0, legendary: 1.0, mythic: 1.0, divine: 0 },
            advanced: { rare: 1.5, superRare: 2.0, epic: 2.5, legendary: 3.0, mythic: 3.5, divine: 0 },
            premium: { rare: 2.0, superRare: 3.0, epic: 4.0, legendary: 5.0, mythic: 6.0, divine: 0 },
            mega: { rare: 3.0, superRare: 5.0, epic: 8.0, legendary: 10.0, mythic: 12.0, divine: 15.0 },
            ultra: { rare: 5.0, superRare: 10.0, epic: 15.0, legendary: 25.0, mythic: 50.0, divine: 100.0 },
            supreme: { rare: 8.0, superRare: 15.0, epic: 25.0, legendary: 50.0, mythic: 100.0, divine: 300.0 }
        };
    }

    initializeFusionData() {
        this.fusionRates = {
            common: { target: 'rare', successRate: 60 },
            rare: { target: 'superRare', successRate: 45 },
            superRare: { target: 'epic', successRate: 30 },
            epic: { target: 'legendary', successRate: 20 },
            legendary: { target: 'mythic', successRate: 10 },
            mythic: { target: 'divine', successRate: 5 }
        };

        this.selectedMaterials = [null, null, null];
        this.selectedRarity = null;

        // 인벤토리 확장 시스템
        this.inventoryUpgradeCosts = [10000, 25000, 100000, 500000]; // 15, 20, 25, 30칸
        this.maxPossibleInventory = 30;
    }

    initializeEventListeners() {
        // 뽑기 버튼
        document.getElementById('basic-pull').addEventListener('click', () => this.pullGacha(1, 'basic'));
        document.getElementById('advanced-pull').addEventListener('click', () => this.pullGacha(1, 'advanced'));
        document.getElementById('premium-pull').addEventListener('click', () => this.pullGacha(1, 'premium'));
        document.getElementById('mega-pull').addEventListener('click', () => this.pullGacha(1, 'mega'));
        document.getElementById('ultra-pull').addEventListener('click', () => this.pullGacha(1, 'ultra'));
        document.getElementById('supreme-pull').addEventListener('click', () => this.pullGacha(1, 'supreme'));

        // 인벤토리 정렬
        document.getElementById('sort-by-rarity').addEventListener('click', () => this.sortInventory('rarity'));
        document.getElementById('sort-by-income').addEventListener('click', () => this.sortInventory('income'));
        document.getElementById('sell-all-common').addEventListener('click', () => this.sellAllCommon());

        // 합성 시스템
        document.getElementById('open-fusion').addEventListener('click', () => this.openFusionModal());

        // 인벤토리 확장
        document.getElementById('expand-inventory').addEventListener('click', () => this.expandInventory());

        // 저장/불러오기
        document.getElementById('save-btn').addEventListener('click', () => this.saveGame());
        document.getElementById('load-btn').addEventListener('click', () => this.loadGame());
        document.getElementById('reset-btn').addEventListener('click', () => this.resetGame());

        // 모달 이벤트
        this.setupModalEvents();

        // 자동 저장 (30초마다)
        setInterval(() => this.autoSave(), 30000);
    }

    setupModalEvents() {
        // 결과 모달
        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeResultModal();
        });

        document.getElementById('confirm-results').addEventListener('click', () => {
            this.closeResultModal();
        });

        // 판매 모달
        document.getElementById('close-sell-modal').addEventListener('click', () => {
            document.getElementById('sell-modal').classList.remove('active');
        });

        document.getElementById('cancel-sell').addEventListener('click', () => {
            document.getElementById('sell-modal').classList.remove('active');
        });

        document.getElementById('confirm-sell').addEventListener('click', () => {
            this.confirmSell();
        });

        // 인벤토리 가득참 모달
        document.getElementById('close-full-modal').addEventListener('click', () => {
            document.getElementById('full-inventory-modal').classList.remove('active');
        });

        document.getElementById('confirm-full').addEventListener('click', () => {
            document.getElementById('full-inventory-modal').classList.remove('active');
        });

        // 합성 모달
        document.getElementById('close-fusion-modal').addEventListener('click', () => {
            this.closeFusionModal();
        });

        document.getElementById('cancel-fusion').addEventListener('click', () => {
            this.closeFusionModal();
        });

        document.getElementById('execute-fusion').addEventListener('click', () => {
            this.executeFusion();
        });

        // 모달 배경 클릭으로 닫기
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    if (modal.id === 'result-modal') {
                        this.closeResultModal();
                    } else {
                        modal.classList.remove('active');
                    }
                }
            });
        });
    }

    pullGacha(count, gachaType) {
        console.log(`뽑기 시도: ${count}회, 타입: ${gachaType}, 애니메이션 플래그: ${this.gachaAnimation}`);

        if (this.gachaAnimation) {
            console.log('애니메이션 진행 중이므로 뽑기 취소');
            return;
        }

        const cost = this.gachaCosts[gachaType];

        console.log(`비용: ${cost} 붓, 보유: ${this.brushes} 붓`);

        if (this.brushes < cost) {
            this.showNotification('붓이 부족합니다!', 'error');
            return;
        }

        if (this.inventory.length + count > this.maxInventorySize) {
            document.getElementById('full-inventory-modal').classList.add('active');
            return;
        }

        this.brushes -= cost;
        this.totalPulls += count;
        this.gachaAnimation = true;
        this.currentGachaType = gachaType;
        this.updateGachaButtons();

        console.log(`뽑기 시작: ${count}회, 남은 붓: ${this.brushes}`);

        // 단계별 애니메이션 시작
        this.startGachaAnimation(count, gachaType);
    }

    startGachaAnimation(count, gachaType) {
        const display = document.getElementById('gacha-display');
        const previewText = document.getElementById('preview-text');
        const rouletteDisplay = document.getElementById('roulette-display');

        // 1단계: 머신 흔들기 (0.5초)
        display.classList.add('shaking');
        previewText.style.display = 'none';

        setTimeout(() => {
            display.classList.remove('shaking');
            display.classList.add('rolling');

            // 2단계: 룰렛 애니메이션 (1.5초)
            rouletteDisplay.classList.add('active');

            setTimeout(() => {
                // 3단계: 결과 생성 및 표시
                const results = [];
                for (let i = 0; i < count; i++) {
                    const result = this.generateRandomColor(gachaType);
                    results.push(result);
                    this.addToInventory(result);
                }

                // 애니메이션 종료
                display.classList.remove('rolling');
                rouletteDisplay.classList.remove('active');

                // 최종 색깔 표시 (1초)
                if (results.length === 1) {
                    this.showSingleResult(results[0]);
                    setTimeout(() => {
                        this.showGachaResults(results);
                        this.resetGachaDisplay();
                    }, 1000);
                } else {
                    this.showGachaResults(results);
                    this.resetGachaDisplay();
                }

                // 애니메이션 완료는 showGachaResults에서 처리
                this.updateUI();
            }, 1500);
        }, 500);
    }

    showSingleResult(color) {
        const preview = document.getElementById('gacha-preview');
        preview.innerHTML = `
            <div class="color-result ${color.rarity}" style="background: ${color.hex}; border-color: ${this.getRarityColor(color.rarity)}">
            </div>
        `;

        // 레어도별 특별 효과
        if (color.rarity === 'legendary') {
            preview.querySelector('.color-result').style.animation = 'legendary-sparkle 1s ease-in-out';
        } else if (color.rarity === 'mythic') {
            preview.querySelector('.color-result').style.animation = 'mythic-rainbow 1s ease-in-out';
        }
    }

    resetGachaDisplay() {
        setTimeout(() => {
            const preview = document.getElementById('gacha-preview');
            preview.innerHTML = `
                <div class="preview-text" id="preview-text">클릭하여 뽑기!</div>
                <div class="roulette-display" id="roulette-display"></div>
            `;
        }, 100);
    }

    generateRandomColor(gachaType = 'basic') {
        const random = Math.random() * 100;
        const multipliers = this.gachaMultipliers[gachaType];

        // 울트라와 슈프림 뽑기는 Super Rare 이상만 나오도록 설정
        let availableRarities;
        let adjustedProbabilities = {};

        if (gachaType === 'ultra' || gachaType === 'supreme') {
            // Super Rare 이상만 허용
            availableRarities = ['superRare', 'epic', 'legendary', 'mythic'];

            if (gachaType === 'ultra') {
                // 울트라 뽑기 확률 (Super Rare 이상만)
                adjustedProbabilities = {
                    superRare: 50,   // 50%
                    epic: 35,        // 35%
                    legendary: 12,   // 12%
                    mythic: 3        // 3%
                };
            } else { // supreme
                // 슈프림 뽑기 확률 (Super Rare 이상만)
                adjustedProbabilities = {
                    superRare: 30,   // 30%
                    epic: 40,        // 40%
                    legendary: 25,   // 25%
                    mythic: 5        // 5%
                };
            }
        } else {
            // 기본 뽑기들은 기존 로직 사용
            availableRarities = ['common', 'rare', 'superRare', 'epic', 'legendary', 'mythic', 'divine'];

            // 기본 확률값들 복사
            for (const rarity in this.colorRarities) {
                adjustedProbabilities[rarity] = this.colorRarities[rarity].probability;
            }

            // 희귀도별 확률 증가 계산
            let totalIncrease = 0;
            const rarityOrder = ['rare', 'superRare', 'epic', 'legendary', 'mythic'];

            for (const rarity of rarityOrder) {
                if (multipliers[rarity] && multipliers[rarity] > 1) {
                    const increase = adjustedProbabilities[rarity] * (multipliers[rarity] - 1);
                    adjustedProbabilities[rarity] += increase;
                    totalIncrease += increase;
                }
            }

            // Common 확률을 줄여서 총합이 100%가 되도록 조정
            adjustedProbabilities.common = Math.max(0, adjustedProbabilities.common - totalIncrease);
        }

        // 누적 확률로 뽑기 결정
        let cumulativeProbability = 0;

        for (const rarityKey of availableRarities) {
            cumulativeProbability += adjustedProbabilities[rarityKey];

            if (random <= cumulativeProbability) {
                const rarityData = this.colorRarities[rarityKey];
                const randomColor = rarityData.colors[Math.floor(Math.random() * rarityData.colors.length)];
                return {
                    id: Date.now() + Math.random(),
                    rarity: rarityKey,
                    ...randomColor,
                    incomePerSecond: rarityData.incomePerSecond,
                    sellPrice: rarityData.sellPrice
                };
            }
        }

        // 폴백: COMMON
        const commonData = this.colorRarities.common;
        const randomColor = commonData.colors[Math.floor(Math.random() * commonData.colors.length)];
        return {
            id: Date.now() + Math.random(),
            rarity: 'common',
            ...randomColor,
            incomePerSecond: commonData.incomePerSecond,
            sellPrice: commonData.sellPrice
        };
    }

    addToInventory(color) {
        if (this.inventory.length < this.maxInventorySize) {
            this.inventory.push(color);
            this.calculateIncomeRate();
            return true;
        }
        return false;
    }

    removeFromInventory(colorId) {
        const index = this.inventory.findIndex(color => String(color.id) === String(colorId));
        if (index !== -1) {
            const removedColor = this.inventory.splice(index, 1)[0];
            this.calculateIncomeRate();
            return removedColor;
        }
        return null;
    }

    calculateIncomeRate() {
        this.incomeRate = this.inventory.reduce((total, color) => total + color.incomePerSecond, 0);
    }

    startIncomeGeneration() {
        setInterval(() => {
            this.brushes += this.incomeRate;
            this.updateBrushDisplay();
            this.updateGachaButtons(); // 버튼 상태도 업데이트
        }, 1000);
    }

    sortInventory(type) {
        if (type === 'rarity') {
            const rarityOrder = ['mythic', 'legendary', 'epic', 'superRare', 'rare', 'common'];
            this.inventory.sort((a, b) => {
                return rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity);
            });
        } else if (type === 'income') {
            this.inventory.sort((a, b) => b.incomePerSecond - a.incomePerSecond);
        }
        this.updateInventoryDisplay();
    }

    sellAllCommon() {
        const commonColors = this.inventory.filter(color => color.rarity === 'common');
        if (commonColors.length === 0) {
            this.showNotification('판매할 일반 색깔이 없습니다.', 'info');
            return;
        }

        const totalSellPrice = commonColors.reduce((total, color) => total + color.sellPrice, 0);

        // 일반 색깔들 제거
        this.inventory = this.inventory.filter(color => color.rarity !== 'common');
        this.brushes += totalSellPrice;
        this.calculateIncomeRate();
        this.updateUI();

        this.showNotification(`일반 색깔 ${commonColors.length}개를 ${totalSellPrice} 붓에 판매했습니다!`, 'success');
    }

    sellColor(colorId) {
        this.colorToSell = this.inventory.find(color => color.id === colorId);
        if (this.colorToSell) {
            this.showSellModal(this.colorToSell);
        }
    }

    confirmSell() {
        if (this.colorToSell) {
            const removedColor = this.removeFromInventory(this.colorToSell.id);
            if (removedColor) {
                this.brushes += removedColor.sellPrice;
                this.showNotification(`${removedColor.name}을(를) ${this.formatNumber(removedColor.sellPrice)} 붓에 판매했습니다!`, 'success');
                this.updateUI();
            }
        }
        document.getElementById('sell-modal').classList.remove('active');
        this.colorToSell = null;
    }

    showGachaResults(results) {
        const modal = document.getElementById('result-modal');
        const resultsContainer = document.getElementById('modal-results');

        resultsContainer.innerHTML = '<div class="results-grid"></div>';
        const grid = resultsContainer.querySelector('.results-grid');

        results.forEach((color, index) => {
            setTimeout(() => {
                const resultElement = document.createElement('div');
                resultElement.className = `result-item ${color.rarity}`;
                resultElement.style.borderColor = this.getRarityColor(color.rarity);

                // 레어도별 특별 애니메이션
                let specialEffect = '';
                if (color.rarity === 'legendary') {
                    specialEffect = 'animation: legendary-sparkle 2s ease-in-out;';
                } else if (color.rarity === 'mythic') {
                    specialEffect = 'animation: mythic-rainbow 2s ease-in-out;';
                } else if (color.rarity === 'epic') {
                    specialEffect = 'animation: glow 1s ease-in-out;';
                }

                resultElement.innerHTML = `
                    <div class="result-color" style="background: ${color.hex}; border-color: ${this.getRarityColor(color.rarity)}; ${specialEffect}">
                    </div>
                    <div class="color-name">${color.name}</div>
                    <div class="color-rarity" style="background: ${this.getRarityColor(color.rarity)}">${this.colorRarities[color.rarity].name}</div>
                    <div class="color-income">${this.formatNumber(color.incomePerSecond)} 붓/초</div>
                `;

                grid.appendChild(resultElement);

                // 희귀도에 따른 특별 효과 및 알림
                if (color.rarity === 'legendary' || color.rarity === 'mythic') {
                    this.showNotification(`🎉 축하합니다! ${color.name} (${this.colorRarities[color.rarity].name})을 획득했습니다!`, 'success');

                    // 화면 진동 효과 시뮬레이션
                    document.body.style.animation = 'machineShake 0.5s ease-in-out';
                    setTimeout(() => {
                        document.body.style.animation = '';
                    }, 500);
                } else if (color.rarity === 'epic') {
                    this.showNotification(`✨ ${color.name} (${this.colorRarities[color.rarity].name})을 획득했습니다!`, 'success');
                }
            }, index * 300);
        });

        // 모달이 열릴 때 애니메이션 플래그 확실히 해제
        this.gachaAnimation = false;
        this.updateGachaButtons();
        console.log('결과 모달 열림, 애니메이션 플래그 해제:', this.gachaAnimation);

        modal.classList.add('active');
    }

    closeResultModal() {
        document.getElementById('result-modal').classList.remove('active');
        // 애니메이션 플래그는 pullGacha의 setTimeout에서만 관리하도록 제거
        this.updateGachaButtons(); // 버튼 상태 업데이트

        // 디버그 로그
        console.log('결과 모달 닫힘, 애니메이션 플래그:', this.gachaAnimation);
    }

    showSellModal(color) {
        const modal = document.getElementById('sell-modal');
        const preview = document.getElementById('sell-preview');

        preview.innerHTML = `
            <div class="result-item ${color.rarity}" style="border-color: ${this.getRarityColor(color.rarity)}">
                <div class="result-color" style="background: ${color.hex}; border-color: ${this.getRarityColor(color.rarity)}"></div>
                <div class="color-name">${color.name}</div>
                <div class="color-rarity" style="background: ${this.getRarityColor(color.rarity)}">${this.colorRarities[color.rarity].name}</div>
                <div class="color-income">${this.formatNumber(color.incomePerSecond)} 붓/초</div>
                <div class="sell-price">판매가: ${this.formatNumber(color.sellPrice)} 붓</div>
            </div>
        `;

        modal.classList.add('active');
    }

    getRarityColor(rarity) {
        const colors = {
            common: '#9e9e9e',
            rare: '#2196f3',
            superRare: '#9c27b0',
            epic: '#ff9800',
            legendary: '#f44336',
            mythic: '#e91e63'
        };
        return colors[rarity] || colors.common;
    }

    updateUI() {
        this.updateBrushDisplay();
        this.updateIncomeDisplay();
        this.updateInventoryDisplay();
        this.updateInventoryCapacityDisplay();
        this.updateGachaButtons();
    }

    updateBrushDisplay() {
        document.getElementById('brush-count').textContent = this.formatNumber(Math.floor(this.brushes));
    }

    updateIncomeDisplay() {
        document.getElementById('income-rate').textContent = this.formatNumber(this.incomeRate);
    }

    updateInventoryDisplay() {
        const grid = document.getElementById('inventory-grid');
        grid.innerHTML = '';

        // 빈 슬롯 먼저 생성
        for (let i = 0; i < this.maxInventorySize; i++) {
            const slot = document.createElement('div');
            slot.className = 'inventory-slot empty';
            grid.appendChild(slot);
        }

        // 실제 색깔들로 슬롯 채우기
        this.inventory.forEach((color, index) => {
            const slot = grid.children[index];
            slot.className = `inventory-slot filled ${color.rarity}`;

            slot.innerHTML = `
                <div class="color-display" style="background: ${color.hex}"></div>
                <div class="color-info">
                    <div class="color-name">${color.name}</div>
                    <div class="color-rarity" style="background: ${this.getRarityColor(color.rarity)}">${this.colorRarities[color.rarity].name}</div>
                    <div class="color-income">${this.formatNumber(color.incomePerSecond)} 붓/초</div>
                </div>
                <button class="sell-btn" data-color-id="${color.id}" title="판매">×</button>
            `;

            // 판매 버튼 이벤트 리스너 추가
            const sellBtn = slot.querySelector('.sell-btn');
            sellBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.sellColor(color.id);
            });
        });

        document.getElementById('inventory-count').textContent = `${this.inventory.length}/${this.maxInventorySize}`;
    }

    updateGachaButtons() {
        const basicBtn = document.getElementById('basic-pull');
        const advancedBtn = document.getElementById('advanced-pull');
        const premiumBtn = document.getElementById('premium-pull');
        const megaBtn = document.getElementById('mega-pull');
        const ultraBtn = document.getElementById('ultra-pull');
        const supremeBtn = document.getElementById('supreme-pull');

        // 각 버튼이 존재하는지 확인
        if (!basicBtn || !advancedBtn || !premiumBtn || !megaBtn) {
            console.log('일부 버튼을 찾을 수 없습니다');
            return;
        }

        const isAnimating = this.gachaAnimation;

        basicBtn.disabled = this.brushes < this.gachaCosts.basic || isAnimating;
        advancedBtn.disabled = this.brushes < this.gachaCosts.advanced || isAnimating;
        premiumBtn.disabled = this.brushes < this.gachaCosts.premium || isAnimating;
        megaBtn.disabled = this.brushes < this.gachaCosts.mega || isAnimating;

        // 울트라와 슈프림 버튼도 업데이트
        if (ultraBtn) {
            ultraBtn.disabled = this.brushes < this.gachaCosts.ultra || isAnimating;
        }
        if (supremeBtn) {
            supremeBtn.disabled = this.brushes < this.gachaCosts.supreme || isAnimating;
        }

        // 인벤토리 체크
        if (this.inventory.length >= this.maxInventorySize) {
            basicBtn.disabled = true;
            advancedBtn.disabled = true;
            premiumBtn.disabled = true;
        }

        if (this.inventory.length >= this.maxInventorySize) {
            megaBtn.disabled = true;
            if (ultraBtn) ultraBtn.disabled = true;
            if (supremeBtn) supremeBtn.disabled = true;
        }

        console.log(`버튼 상태 업데이트 - 애니메이션: ${isAnimating}, 붓: ${this.brushes}`);
    }

    // 합성 시스템
    openFusionModal() {
        this.selectedMaterials = [null, null, null];
        this.selectedRarity = null;
        this.setupFusionInterface();
        document.getElementById('fusion-modal').classList.add('active');
    }

    closeFusionModal() {
        document.getElementById('fusion-modal').classList.remove('active');
        this.selectedMaterials = [null, null, null];
        this.selectedRarity = null;

        // 모달 내용 초기화
        const materialsContainer = document.getElementById('fusion-materials');
        const rarityTabs = document.getElementById('rarity-tabs');
        const executeBtn = document.getElementById('execute-fusion');

        if (materialsContainer) {
            materialsContainer.innerHTML = '<p>등급을 선택하면 합성 가능한 색깔들이 표시됩니다.</p>';
        }

        if (rarityTabs) {
            rarityTabs.innerHTML = '';
        }

        if (executeBtn) {
            executeBtn.disabled = true;
        }

        this.updateFusionPreview();
    }

    setupFusionInterface() {
        this.setupRarityTabs();
        this.updateFusionMaterials();
        this.updateFusionPreview();
    }

    setupRarityTabs() {
        const tabsContainer = document.getElementById('rarity-tabs');
        if (!tabsContainer) {
            console.error('rarity-tabs 요소를 찾을 수 없습니다.');
            return;
        }

        tabsContainer.innerHTML = '';

        const fusableRarities = ['common', 'rare', 'superRare', 'epic', 'legendary'];

        console.log('인벤토리 상태:', this.inventory);

        fusableRarities.forEach(rarity => {
            const count = this.inventory.filter(color => color.rarity === rarity).length;
            console.log(`${rarity} 등급: ${count}개`);

            if (count >= 3) {
                const tab = document.createElement('button');
                tab.className = `rarity-tab ${rarity}`;
                tab.textContent = `${this.colorRarities[rarity].name} (${count}개)`;
                tab.addEventListener('click', () => {
                    console.log(`${rarity} 탭 클릭됨`);
                    this.selectFusionRarity(rarity);
                });
                tabsContainer.appendChild(tab);
            }
        });

        if (tabsContainer.children.length === 0) {
            tabsContainer.innerHTML = '<p>합성 가능한 색깔이 충분하지 않습니다. (같은 등급 3개 필요)</p>';
        }

        console.log('합성 탭 설정 완료, 탭 수:', tabsContainer.children.length);
    }

    selectFusionRarity(rarity) {
        this.selectedRarity = rarity;
        this.selectedMaterials = [null, null, null];

        // 탭 활성화 표시
        document.querySelectorAll('.rarity-tab').forEach(tab => tab.classList.remove('active'));
        document.querySelector(`.rarity-tab.${rarity}`).classList.add('active');

        this.updateFusionMaterials();
        this.updateFusionPreview();
    }

    updateFusionMaterials() {
        const materialsContainer = document.getElementById('fusion-materials');
        const statusContainer = document.getElementById('fusion-status');
        const selectedCountSpan = document.getElementById('selected-count');

        if (!this.selectedRarity) {
            materialsContainer.innerHTML = '<p>등급을 선택하면 합성 가능한 색깔들이 표시됩니다.</p>';
            if (statusContainer) statusContainer.style.display = 'none';
            return;
        }

        // 선택된 재료 개수 업데이트
        const selectedCount = this.selectedMaterials.filter(id => id !== null).length;
        if (selectedCountSpan) selectedCountSpan.textContent = selectedCount;
        if (statusContainer) statusContainer.style.display = 'block';

        const availableColors = this.inventory.filter(color => color.rarity === this.selectedRarity);

        materialsContainer.innerHTML = `
            <h4>선택 가능한 ${this.colorRarities[this.selectedRarity].name} 색깔들</h4>
            <div class="material-grid">
                ${availableColors.map(color => {
                    const isSelected = this.selectedMaterials.includes(color.id);
                    const slotNumber = isSelected ? this.selectedMaterials.indexOf(color.id) + 1 : '';
                    return `
                        <div class="material-item ${isSelected ? 'selected' : ''}"
                             data-color-id="${color.id}">
                            <div class="color-display" style="background: ${color.hex}"></div>
                            <div class="color-name">${color.name}</div>
                            <div class="color-income">${this.formatNumber(color.incomePerSecond)} 붓/초</div>
                            ${isSelected ? `<div class="slot-indicator">${slotNumber}</div>` : ''}
                        </div>
                    `;
                }).join('')}
            </div>
        `;

        // 직접 이벤트 리스너 추가 방식
        const materialItems = document.querySelectorAll('.material-item');
        console.log('재료 아이템 개수:', materialItems.length);

        materialItems.forEach(item => {
            item.style.cursor = 'pointer';
            item.onclick = () => {
                const colorId = item.getAttribute('data-color-id');
                console.log('재료 클릭됨:', colorId, '현재 선택된 재료:', this.selectedMaterials);
                this.toggleMaterial(colorId);
            };
        });
    }

    toggleMaterial(colorId) {
        console.log('toggleMaterial 호출됨. colorId:', colorId);
        console.log('현재 selectedMaterials:', this.selectedMaterials);

        const index = this.selectedMaterials.indexOf(colorId);
        console.log('colorId의 인덱스:', index);

        if (index === -1) {
            // 새로 선택하는 경우
            // null이나 undefined를 제외한 실제 선택된 재료 개수 확인
            const actualSelectedCount = this.selectedMaterials.filter(id => id !== null && id !== undefined).length;

            if (actualSelectedCount < 3) {
                // 빈 슬롯을 찾아서 채우기
                const emptyIndex = this.selectedMaterials.findIndex(id => id === null || id === undefined);
                if (emptyIndex !== -1) {
                    this.selectedMaterials[emptyIndex] = colorId;
                } else {
                    this.selectedMaterials.push(colorId);
                }
                console.log('재료 추가됨. 새로운 selectedMaterials:', this.selectedMaterials);
            } else {
                this.showNotification('최대 3개까지만 선택할 수 있습니다.', 'warning');
                return;
            }
        } else {
            // 이미 선택된 경우 제거 - null로 설정하여 슬롯 유지
            this.selectedMaterials[index] = null;
            console.log('재료 제거됨. 새로운 selectedMaterials:', this.selectedMaterials);
        }

        console.log('updateFusionMaterials 호출 전');
        this.updateFusionMaterials();
        console.log('updateFusionPreview 호출 전');
        this.updateFusionPreview();
        console.log('toggleMaterial 완료');
    }

    removeMaterialFromSlot(slotIndex) {
        if (slotIndex >= 0 && slotIndex < 3) {
            // 해당 슬롯을 null로 설정하여 빈 슬롯으로 만들기
            if (this.selectedMaterials[slotIndex]) {
                this.selectedMaterials[slotIndex] = null;
                this.updateFusionMaterials();
                this.updateFusionPreview();
            }
        }
    }

    updateFusionPreview() {
        console.log('updateFusionPreview 시작');
        const materialSlots = document.querySelectorAll('.material-slot');
        const resultSlot = document.querySelector('.result-slot');
        const successRateElement = document.getElementById('success-rate');
        const executeBtn = document.getElementById('execute-fusion');

        console.log('찾은 슬롯 개수:', materialSlots.length);
        console.log('현재 selectedMaterials:', this.selectedMaterials);

        // 선택된 재료들 표시 (3개 슬롯 고정)
        for (let index = 0; index < 3; index++) {
            const slot = materialSlots[index];
            if (!slot) continue;

            const materialId = this.selectedMaterials[index];
            console.log(`슬롯 ${index + 1} 처리 중, selectedMaterial:`, materialId);

            if (materialId) {
                const color = this.inventory.find(c => c.id === materialId);
                console.log(`슬롯 ${index + 1}에 색깔 찾음:`, color);

                if (color) {
                    slot.innerHTML = `
                        <div class="fusion-slot-color" style="
                            width: 60px;
                            height: 60px;
                            background: ${color.hex};
                            border: 3px solid white;
                            border-radius: 50%;
                            margin: 0 auto 5px auto;
                            box-shadow: 0 0 10px rgba(0,0,0,0.5);
                        "></div>
                        <div class="fusion-slot-name" style="
                            font-size: 0.65rem;
                            color: white;
                            text-align: center;
                            font-weight: bold;
                            text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
                        ">${color.name}</div>
                        <button class="remove-material-btn" data-slot="${index}">×</button>
                    `;
                    slot.classList.remove('empty');
                    slot.style.background = `${this.getRarityColor(color.rarity)}40`;
                    slot.style.border = `3px solid ${this.getRarityColor(color.rarity)}`;
                    slot.style.boxShadow = `0 0 15px ${this.getRarityColor(color.rarity)}80`;
                } else {
                    slot.innerHTML = `<div class="slot-number">${index + 1}</div>`;
                    slot.classList.add('empty');
                    slot.style.background = '';
                    slot.style.border = '';
                    slot.style.boxShadow = '';
                }
            } else {
                slot.innerHTML = `<div class="slot-number" style="
                    font-size: 2rem;
                    color: rgba(255,255,255,0.3);
                    font-weight: bold;
                ">${index + 1}</div>`;
                slot.classList.add('empty');
                slot.style.background = '';
                slot.style.border = '';
                slot.style.boxShadow = '';
            }
        }

        // 재료 제거 버튼 이벤트 추가
        document.querySelectorAll('.remove-material-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const slotIndex = parseInt(btn.getAttribute('data-slot'));
                this.removeMaterialFromSlot(slotIndex);
            });
        });

        // 결과 미리보기
        const validMaterials = this.selectedMaterials.filter(id => id !== null && id !== undefined);
        if (validMaterials.length === 3 && this.selectedRarity) {
            const targetRarity = this.fusionRates[this.selectedRarity].target;
            const successRate = this.fusionRates[this.selectedRarity].successRate;

            resultSlot.innerHTML = `
                <div class="result-rarity">${this.colorRarities[targetRarity].name}</div>
                <div class="result-hint">랜덤 색깔</div>
            `;
            resultSlot.classList.remove('empty');
            resultSlot.className = `result-slot ${targetRarity}`;

            successRateElement.textContent = `성공률: ${successRate}%`;
            executeBtn.disabled = false;
        } else {
            resultSlot.innerHTML = '?';
            resultSlot.classList.add('empty');
            resultSlot.className = 'result-slot empty';

            successRateElement.textContent = '성공률: -';
            executeBtn.disabled = true;
        }
    }

    executeFusion() {
        const validMaterials = this.selectedMaterials.filter(id => id !== null && id !== undefined); // null이 아닌 재료만 필터링
        console.log('합성 실행 - 유효한 재료들:', validMaterials);
        console.log('전체 인벤토리:', this.inventory);

        if (validMaterials.length !== 3 || !this.selectedRarity) {
            this.showNotification('재료를 3개 선택해주세요.', 'error');
            return;
        }

        // 합성 가능한지 재료가 실제로 인벤토리에 있는지 확인
        const materialColors = [];
        for (let i = 0; i < validMaterials.length; i++) {
            const materialId = validMaterials[i];
            const color = this.inventory.find(item => String(item.id) === String(materialId));
            console.log(`재료 ${i + 1}: ID=${materialId}, 찾은 색깔:`, color);
            console.log('인벤토리 아이템들:', this.inventory.map(item => ({ id: item.id, name: item.name })));
            materialColors.push(color);
        }

        const missingMaterials = materialColors.filter(color => !color);
        if (missingMaterials.length > 0) {
            console.log('찾을 수 없는 재료들:', missingMaterials);
            console.log('validMaterials:', validMaterials);
            console.log('전체 인벤토리 ID들:', this.inventory.map(item => item.id));
            this.showNotification('선택된 재료를 찾을 수 없습니다.', 'error');
            return;
        }

        const fusionData = this.fusionRates[this.selectedRarity];
        if (!fusionData) {
            this.showNotification('합성할 수 없는 등급입니다.', 'error');
            return;
        }

        const successRate = fusionData.successRate;
        const isSuccess = Math.random() * 100 < successRate;

        // 재료 제거
        validMaterials.forEach(materialId => {
            this.removeFromInventory(materialId);
        });

        if (isSuccess) {
            // 성공: 더 높은 등급 생성
            const targetRarity = fusionData.target;
            const targetRarityData = this.colorRarities[targetRarity];
            const randomColor = targetRarityData.colors[Math.floor(Math.random() * targetRarityData.colors.length)];

            const newColor = {
                id: Date.now() + Math.random(),
                rarity: targetRarity,
                ...randomColor,
                incomePerSecond: targetRarityData.incomePerSecond,
                sellPrice: targetRarityData.sellPrice
            };

            if (this.addToInventory(newColor)) {
                this.showNotification(`🎉 합성 성공! ${newColor.name} (${targetRarityData.name})을 획득했습니다!`, 'success');

                // 특별 효과
                if (targetRarity === 'legendary' || targetRarity === 'mythic' || targetRarity === 'divine') {
                    document.body.style.animation = 'machineShake 0.5s ease-in-out';
                    setTimeout(() => {
                        document.body.style.animation = '';
                    }, 500);
                }
            } else {
                this.showNotification('인벤토리가 가득 찼습니다!', 'error');
            }
        } else {
            // 실패: 아무것도 얻지 못함
            this.showNotification(`💔 합성 실패... 재료가 소실되었습니다.`, 'error');
        }

        this.updateUI();
        this.closeFusionModal();
    }

    // 인벤토리 확장 시스템
    expandInventory() {
        const currentLevel = Math.floor((this.maxInventorySize - 10) / 5);

        if (currentLevel >= this.inventoryUpgradeCosts.length) {
            this.showNotification('인벤토리가 이미 최대 크기입니다!', 'info');
            return;
        }

        const cost = this.inventoryUpgradeCosts[currentLevel];
        const nextSize = this.maxInventorySize + 5;

        if (this.brushes < cost) {
            this.showNotification(`붓이 부족합니다! (${cost} 붓 필요)`, 'error');
            return;
        }

        if (confirm(`인벤토리를 ${nextSize}칸으로 확장하시겠습니까?\n비용: ${cost} 붓`)) {
            this.brushes -= cost;
            this.maxInventorySize = nextSize;
            this.updateInventoryCapacityDisplay();
            this.updateInventoryDisplay();
            this.updateUI();
            this.showNotification(`인벤토리가 ${nextSize}칸으로 확장되었습니다!`, 'success');
        }
    }

    updateInventoryCapacityDisplay() {
        const capacityElement = document.getElementById('inventory-capacity');
        const expandBtn = document.getElementById('expand-inventory');

        capacityElement.textContent = `최대 ${this.maxInventorySize}개까지 보유 가능`;

        // 확장 버튼 업데이트
        const currentLevel = Math.floor((this.maxInventorySize - 10) / 5);

        if (currentLevel >= this.inventoryUpgradeCosts.length) {
            expandBtn.textContent = '📈 최대 확장 완료';
            expandBtn.disabled = true;
        } else {
            const nextCost = this.inventoryUpgradeCosts[currentLevel];
            const nextSize = this.maxInventorySize + 5;
            expandBtn.textContent = `📈 확장 (${nextSize}칸) - ${nextCost} 붓`;
            expandBtn.disabled = this.brushes < nextCost;
        }
    }

    showLoadingOverlay() {
        document.getElementById('loading-overlay').classList.add('active');
    }

    hideLoadingOverlay() {
        document.getElementById('loading-overlay').classList.remove('active');
    }

    showNotification(message, type = 'info') {
        const container = document.getElementById('notification-container');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        container.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    saveGame() {
        const saveData = {
            brushes: this.brushes,
            inventory: this.inventory,
            incomeRate: this.incomeRate,
            totalPulls: this.totalPulls,
            maxInventorySize: this.maxInventorySize,
            lastSaveTime: Date.now(),
            version: '1.1'
        };

        localStorage.setItem('colorGachaSave', JSON.stringify(saveData));
        this.showNotification('게임이 저장되었습니다!', 'success');
    }

    loadGame() {
        try {
            const saveData = JSON.parse(localStorage.getItem('colorGachaSave'));

            if (!saveData) {
                this.showNotification('저장된 게임이 없습니다!', 'error');
                return;
            }

            this.brushes = saveData.brushes || 500;
            this.inventory = saveData.inventory || [];
            this.incomeRate = saveData.incomeRate || 0;
            this.totalPulls = saveData.totalPulls || 0;
            this.maxInventorySize = saveData.maxInventorySize || 10;

            // 오프라인 수익 계산 (최대 24시간)
            if (saveData.lastSaveTime) {
                const offlineTime = Math.min((Date.now() - saveData.lastSaveTime) / 1000, 86400); // 최대 24시간
                const offlineIncome = Math.floor(offlineTime * this.incomeRate);

                if (offlineIncome > 0) {
                    this.brushes += offlineIncome;
                    this.showNotification(`오프라인 동안 ${offlineIncome} 붓을 획득했습니다!`, 'success');
                }
            }

            this.calculateIncomeRate();
            this.updateUI();
            this.showNotification('게임을 불러왔습니다!', 'success');

        } catch (error) {
            this.showNotification('게임 불러오기에 실패했습니다!', 'error');
            console.error('Load game error:', error);
        }
    }

    autoSave() {
        this.saveGame();
    }

    resetGame() {
        if (confirm('정말로 게임을 초기화하시겠습니까? 모든 진행상황이 삭제됩니다.')) {
            try {
                // 로컬스토리지 초기화
                localStorage.removeItem('colorGachaSave');

                // 게임 상태 초기화
                this.brushes = 500;
                this.inventory = [];
                this.incomeRate = 0;
                this.totalPulls = 0;
                this.maxInventorySize = 10;
                this.gachaAnimation = false;

                // UI 업데이트
                this.updateUI();

                // 성공 메시지
                this.showNotification('게임이 초기화되었습니다!', 'success');

                console.log('게임 초기화 완료');
            } catch (error) {
                console.error('초기화 오류:', error);
                this.showNotification('초기화 중 오류가 발생했습니다!', 'error');
            }
        }
    }
}

// 게임 초기화
let game;

document.addEventListener('DOMContentLoaded', () => {
    game = new GameState();

    // 게임 시작 시 저장된 데이터 자동 로드
    const saveData = localStorage.getItem('colorGachaSave');
    if (saveData) {
        game.loadGame();
    }

    console.log('색깔 뽑기 게임이 시작되었습니다!');
});

// 페이지 닫기 전 자동 저장
window.addEventListener('beforeunload', () => {
    if (game) {
        game.saveGame();
    }
});