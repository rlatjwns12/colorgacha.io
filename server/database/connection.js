const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class DatabaseConnection {
    constructor() {
        this.dbPath = path.join(__dirname, 'game.db');
        this.db = null;
    }

    // 데이터베이스 연결
    connect() {
        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('데이터베이스 연결 실패:', err.message);
                    reject(err);
                } else {
                    console.log('[DB] SQLite 데이터베이스 연결 성공');
                    // 외래 키 제약 조건 활성화
                    this.db.run('PRAGMA foreign_keys = ON');
                    resolve(this.db);
                }
            });
        });
    }

    // 단일 쿼리 실행
    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    console.error('쿼리 실행 실패:', err.message);
                    console.error('SQL:', sql);
                    console.error('Params:', params);
                    reject(err);
                } else {
                    resolve({
                        lastID: this.lastID,
                        changes: this.changes
                    });
                }
            });
        });
    }

    // 단일 행 조회
    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    console.error('쿼리 실행 실패:', err.message);
                    console.error('SQL:', sql);
                    console.error('Params:', params);
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    // 다중 행 조회
    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    console.error('쿼리 실행 실패:', err.message);
                    console.error('SQL:', sql);
                    console.error('Params:', params);
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    // 트랜잭션 시작
    beginTransaction() {
        return this.run('BEGIN TRANSACTION');
    }

    // 트랜잭션 커밋
    commit() {
        return this.run('COMMIT');
    }

    // 트랜잭션 롤백
    rollback() {
        return this.run('ROLLBACK');
    }

    // 트랜잭션 래퍼
    async transaction(callback) {
        try {
            await this.beginTransaction();
            const result = await callback(this);
            await this.commit();
            return result;
        } catch (error) {
            await this.rollback();
            throw error;
        }
    }

    // 연결 닫기
    close() {
        if (this.db) {
            this.db.close((err) => {
                if (err) {
                    console.error('데이터베이스 연결 종료 실패:', err.message);
                } else {
                    console.log('데이터베이스 연결 종료');
                }
            });
        }
    }

    // 헬스 체크
    async healthCheck() {
        try {
            await this.get('SELECT 1 as test');
            return true;
        } catch (error) {
            console.error('데이터베이스 헬스 체크 실패:', error);
            return false;
        }
    }
}

// 싱글톤 인스턴스
let dbInstance = null;

function getDatabase() {
    if (!dbInstance) {
        dbInstance = new DatabaseConnection();
    }
    return dbInstance;
}

module.exports = {
    DatabaseConnection,
    getDatabase
};