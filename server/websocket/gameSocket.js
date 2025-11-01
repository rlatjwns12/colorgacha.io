const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'color-gacha-super-secret-key-2024';

class GameWebSocket {
    constructor(server) {
        this.wss = new WebSocket.Server({ server });
        this.clients = new Map(); // userId -> WebSocket
        this.guestClients = new Map(); // guestId -> WebSocket

        this.setupWebSocket();
    }

    setupWebSocket() {
        this.wss.on('connection', (ws, req) => {
            console.log('새로운 WebSocket 연결');

            // 연결 시 인증 처리
            ws.on('message', async (message) => {
                try {
                    const data = JSON.parse(message);

                    if (data.type === 'auth') {
                        await this.handleAuth(ws, data);
                    } else if (data.type === 'guest') {
                        await this.handleGuestAuth(ws, data);
                    } else {
                        await this.handleMessage(ws, data);
                    }
                } catch (error) {
                    console.error('WebSocket 메시지 처리 오류:', error);
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: '메시지 처리 중 오류가 발생했습니다.'
                    }));
                }
            });

            ws.on('close', () => {
                this.handleDisconnect(ws);
            });

            ws.on('error', (error) => {
                console.error('WebSocket 오류:', error);
            });
        });
    }

    async handleAuth(ws, data) {
        try {
            const { token } = data;

            if (!token) {
                ws.send(JSON.stringify({
                    type: 'auth_error',
                    message: '토큰이 필요합니다.'
                }));
                return;
            }

            const decoded = jwt.verify(token, JWT_SECRET);
            const user = await User.findById(decoded.id);

            if (!user) {
                ws.send(JSON.stringify({
                    type: 'auth_error',
                    message: '사용자를 찾을 수 없습니다.'
                }));
                return;
            }

            // 기존 연결 종료
            if (this.clients.has(user.id)) {
                const existingWs = this.clients.get(user.id);
                existingWs.close();
            }

            // 새 연결 등록
            ws.userId = user.id;
            ws.isAuthenticated = true;
            this.clients.set(user.id, ws);

            ws.send(JSON.stringify({
                type: 'auth_success',
                message: '인증 성공',
                user: user.toJSON()
            }));

            console.log(`사용자 ${user.username} 연결됨`);

        } catch (error) {
            console.error('인증 오류:', error);
            ws.send(JSON.stringify({
                type: 'auth_error',
                message: '인증에 실패했습니다.'
            }));
        }
    }

    async handleGuestAuth(ws, data) {
        const { guestId } = data;

        if (!guestId) {
            ws.send(JSON.stringify({
                type: 'auth_error',
                message: '게스트 ID가 필요합니다.'
            }));
            return;
        }

        // 기존 게스트 연결 종료
        if (this.guestClients.has(guestId)) {
            const existingWs = this.guestClients.get(guestId);
            existingWs.close();
        }

        ws.guestId = guestId;
        ws.isGuest = true;
        this.guestClients.set(guestId, ws);

        ws.send(JSON.stringify({
            type: 'auth_success',
            message: '게스트 인증 성공',
            guestId
        }));

        console.log(`게스트 ${guestId} 연결됨`);
    }

    async handleMessage(ws, data) {
        if (!ws.isAuthenticated && !ws.isGuest) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '인증이 필요합니다.'
            }));
            return;
        }

        switch (data.type) {
            case 'ping':
                ws.send(JSON.stringify({ type: 'pong' }));
                break;

            case 'sync_request':
                await this.handleSyncRequest(ws);
                break;

            case 'income_update':
                await this.handleIncomeUpdate(ws, data);
                break;

            case 'inventory_update':
                await this.handleInventoryUpdate(ws, data);
                break;

            default:
                ws.send(JSON.stringify({
                    type: 'error',
                    message: '알 수 없는 메시지 타입입니다.'
                }));
        }
    }

    async handleSyncRequest(ws) {
        try {
            if (ws.isGuest) {
                // 게스트는 기본 데이터 반환
                ws.send(JSON.stringify({
                    type: 'sync_response',
                    data: User.createGuest().gameState
                }));
                return;
            }

            const user = await User.findById(ws.userId);
            const gameState = await user.getGameState();
            const inventory = await user.getInventory();

            ws.send(JSON.stringify({
                type: 'sync_response',
                data: {
                    gameState,
                    inventory
                }
            }));

        } catch (error) {
            console.error('동기화 요청 처리 오류:', error);
            ws.send(JSON.stringify({
                type: 'error',
                message: '동기화 요청 처리 중 오류가 발생했습니다.'
            }));
        }
    }

    async handleIncomeUpdate(ws, data) {
        try {
            if (ws.isGuest) {
                // 게스트는 서버에 저장하지 않음
                return;
            }

            const { income, brushes } = data;
            const db = require('../database/connection').getDatabase();

            await db.run(
                'UPDATE game_states SET brushes = ? WHERE user_id = ?',
                [brushes, ws.userId]
            );

            // 다른 클라이언트에 알림 (같은 사용자의 다른 탭/기기)
            this.broadcastToUser(ws.userId, {
                type: 'income_updated',
                data: { income, brushes }
            });

        } catch (error) {
            console.error('수익 업데이트 오류:', error);
        }
    }

    async handleInventoryUpdate(ws, data) {
        try {
            if (ws.isGuest) {
                return;
            }

            // 인벤토리 변경사항을 다른 클라이언트에 브로드캐스트
            this.broadcastToUser(ws.userId, {
                type: 'inventory_updated',
                data: data.inventory
            });

        } catch (error) {
            console.error('인벤토리 업데이트 오류:', error);
        }
    }

    handleDisconnect(ws) {
        if (ws.userId) {
            this.clients.delete(ws.userId);
            console.log(`사용자 ${ws.userId} 연결 해제됨`);
        }

        if (ws.guestId) {
            this.guestClients.delete(ws.guestId);
            console.log(`게스트 ${ws.guestId} 연결 해제됨`);
        }
    }

    // 특정 사용자에게 메시지 전송
    sendToUser(userId, message) {
        const ws = this.clients.get(userId);
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
            return true;
        }
        return false;
    }

    // 특정 사용자의 모든 연결에 브로드캐스트 (현재 연결 제외)
    broadcastToUser(userId, message, excludeWs = null) {
        const ws = this.clients.get(userId);
        if (ws && ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
        }
    }

    // 게스트에게 메시지 전송
    sendToGuest(guestId, message) {
        const ws = this.guestClients.get(guestId);
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
            return true;
        }
        return false;
    }

    // 모든 클라이언트에 브로드캐스트
    broadcast(message) {
        this.wss.clients.forEach(ws => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(message));
            }
        });
    }

    // 연결된 클라이언트 수 조회
    getStats() {
        return {
            total: this.wss.clients.size,
            authenticated: this.clients.size,
            guests: this.guestClients.size
        };
    }

    // 정기적으로 끊어진 연결 정리
    cleanup() {
        this.wss.clients.forEach(ws => {
            if (ws.readyState === WebSocket.CLOSED) {
                this.handleDisconnect(ws);
            }
        });
    }
}

module.exports = GameWebSocket;