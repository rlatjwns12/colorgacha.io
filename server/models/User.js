const { getDatabase } = require('../database/connection');
const AuthMiddleware = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

class User {
    constructor(data = {}) {
        this.id = data.id;
        this.username = data.username;
        this.email = data.email;
        this.passwordHash = data.password_hash;
        this.createdAt = data.created_at;
        this.lastLogin = data.last_login;
        this.isActive = data.is_active;
    }

    // 사용자 생성
    static async create(userData) {
        const db = getDatabase();
        const { username, email, password } = userData;

        // 입력 검증
        if (!username || !email || !password) {
            throw new Error('사용자명, 이메일, 비밀번호는 필수입니다.');
        }

        // 이메일/사용자명 중복 검사
        const existingUser = await db.get(
            'SELECT id FROM users WHERE username = ? OR email = ?',
            [username, email]
        );

        if (existingUser) {
            throw new Error('이미 존재하는 사용자명 또는 이메일입니다.');
        }

        // 비밀번호 해시
        const passwordHash = await AuthMiddleware.hashPassword(password);

        // 사용자 생성
        const result = await db.run(
            `INSERT INTO users (username, email, password_hash)
             VALUES (?, ?, ?)`,
            [username, email, passwordHash]
        );

        // 게임 상태 초기화
        await db.run(
            `INSERT INTO game_states (user_id, brushes, income_rate, max_inventory_size)
             VALUES (?, 500, 0.0, 10)`,
            [result.lastID]
        );

        // 생성된 사용자 반환
        return await User.findById(result.lastID);
    }

    // 로그인
    static async authenticate(email, password) {
        const db = getDatabase();

        const userData = await db.get(
            'SELECT * FROM users WHERE email = ? AND is_active = 1',
            [email]
        );

        if (!userData) {
            throw new Error('존재하지 않는 사용자입니다.');
        }

        const isValid = await AuthMiddleware.comparePassword(password, userData.password_hash);
        if (!isValid) {
            throw new Error('비밀번호가 올바르지 않습니다.');
        }

        // 마지막 로그인 시간 업데이트
        await db.run(
            'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
            [userData.id]
        );

        return new User(userData);
    }

    // ID로 사용자 찾기
    static async findById(id) {
        const db = getDatabase();
        const userData = await db.get(
            'SELECT * FROM users WHERE id = ? AND is_active = 1',
            [id]
        );

        return userData ? new User(userData) : null;
    }

    // 이메일로 사용자 찾기
    static async findByEmail(email) {
        const db = getDatabase();
        const userData = await db.get(
            'SELECT * FROM users WHERE email = ? AND is_active = 1',
            [email]
        );

        return userData ? new User(userData) : null;
    }

    // 사용자명으로 사용자 찾기
    static async findByUsername(username) {
        const db = getDatabase();
        const userData = await db.get(
            'SELECT * FROM users WHERE username = ? AND is_active = 1',
            [username]
        );

        return userData ? new User(userData) : null;
    }

    // 사용자 게임 상태 조회
    async getGameState() {
        const db = getDatabase();
        const gameState = await db.get(
            'SELECT * FROM game_states WHERE user_id = ?',
            [this.id]
        );

        if (!gameState) {
            // 게임 상태가 없으면 생성
            await db.run(
                `INSERT INTO game_states (user_id, brushes, income_rate, max_inventory_size)
                 VALUES (?, 500, 0.0, 10)`,
                [this.id]
            );
            return await this.getGameState();
        }

        return gameState;
    }

    // 사용자 인벤토리 조회
    async getInventory() {
        const db = getDatabase();
        const inventory = await db.all(`
            SELECT ui.unique_id, ui.obtained_at,
                   cd.name, cd.hex_color, cd.rarity,
                   cd.income_per_second, cd.sell_price
            FROM user_inventory ui
            JOIN color_definitions cd ON ui.color_id = cd.id
            WHERE ui.user_id = ?
            ORDER BY ui.obtained_at DESC
        `, [this.id]);

        return inventory;
    }

    // 사용자 통계 조회
    async getStatistics() {
        const db = getDatabase();
        const stats = await db.all(
            'SELECT stat_name, stat_value FROM game_statistics WHERE user_id = ?',
            [this.id]
        );

        // 기본 통계로 변환
        const statsObj = {
            totalPulls: 0,
            totalFusions: 0,
            totalSpent: 0,
            totalEarned: 0,
            bestRarity: 'common'
        };

        stats.forEach(stat => {
            statsObj[stat.stat_name] = stat.stat_value;
        });

        return statsObj;
    }

    // 통계 업데이트
    async updateStatistic(statName, value) {
        const db = getDatabase();
        await db.run(`
            INSERT OR REPLACE INTO game_statistics (user_id, stat_name, stat_value, updated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        `, [this.id, statName, value]);
    }

    // JWT 토큰 생성
    generateToken() {
        return AuthMiddleware.generateToken({
            id: this.id,
            username: this.username,
            email: this.email
        });
    }

    // 사용자 정보 객체로 변환 (패스워드 제외)
    toJSON() {
        return {
            id: this.id,
            username: this.username,
            email: this.email,
            createdAt: this.createdAt,
            lastLogin: this.lastLogin
        };
    }

    // 게스트 사용자 생성
    static createGuest() {
        const guestId = `guest_${uuidv4()}`;
        return {
            id: guestId,
            username: `게스트_${guestId.slice(-8)}`,
            email: null,
            isGuest: true,
            gameState: {
                brushes: 500,
                incomeRate: 0,
                maxInventorySize: 10,
                inventory: []
            }
        };
    }
}

module.exports = User;