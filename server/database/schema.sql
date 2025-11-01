-- 색깔 뽑기 게임 데이터베이스 스키마

-- 사용자 테이블
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME,
    is_active BOOLEAN DEFAULT 1
);

-- 게임 상태 테이블
CREATE TABLE IF NOT EXISTS game_states (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    brushes INTEGER DEFAULT 500,
    income_rate REAL DEFAULT 0.0,
    max_inventory_size INTEGER DEFAULT 10,
    total_pulls INTEGER DEFAULT 0,
    last_save_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 색깔 정의 테이블 (마스터 데이터)
CREATE TABLE IF NOT EXISTS color_definitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(50) NOT NULL,
    hex_color VARCHAR(7) NOT NULL,
    rarity VARCHAR(20) NOT NULL CHECK (rarity IN ('common', 'rare', 'superRare', 'epic', 'legendary', 'mythic', 'divine')),
    income_per_second REAL NOT NULL,
    sell_price INTEGER NOT NULL,
    probability REAL NOT NULL
);

-- 사용자 인벤토리 테이블
CREATE TABLE IF NOT EXISTS user_inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    color_id INTEGER NOT NULL,
    unique_id VARCHAR(50) NOT NULL, -- 클라이언트에서 사용하는 고유 ID
    obtained_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (color_id) REFERENCES color_definitions(id)
);

-- 뽑기 히스토리 테이블
CREATE TABLE IF NOT EXISTS gacha_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    gacha_type VARCHAR(20) NOT NULL CHECK (gacha_type IN ('basic', 'advanced', 'premium', 'mega')),
    cost INTEGER NOT NULL,
    color_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (color_id) REFERENCES color_definitions(id)
);

-- 합성 히스토리 테이블
CREATE TABLE IF NOT EXISTS fusion_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    material_ids TEXT NOT NULL, -- JSON 배열로 저장
    result_color_id INTEGER, -- 성공 시에만 값
    success BOOLEAN NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (result_color_id) REFERENCES color_definitions(id)
);

-- 게임 통계 테이블
CREATE TABLE IF NOT EXISTS game_statistics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    stat_name VARCHAR(50) NOT NULL,
    stat_value INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, stat_name)
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_user_inventory_user_id ON user_inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_gacha_history_user_id ON gacha_history(user_id);
CREATE INDEX IF NOT EXISTS idx_fusion_history_user_id ON fusion_history(user_id);
CREATE INDEX IF NOT EXISTS idx_game_statistics_user_id ON game_statistics(user_id);
CREATE INDEX IF NOT EXISTS idx_color_definitions_rarity ON color_definitions(rarity);

-- 트리거: game_states 업데이트 시간 자동 갱신
CREATE TRIGGER IF NOT EXISTS update_game_states_timestamp
    AFTER UPDATE ON game_states
    FOR EACH ROW
BEGIN
    UPDATE game_states SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;