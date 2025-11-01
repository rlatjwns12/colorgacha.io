# 🎨 Color Gacha Server

완전한 서버-클라이언트 구조의 색깔 뽑기 게임 서버입니다.

## 🚀 빠른 시작

### 1. 의존성 설치
```bash
cd server
npm install
```

### 2. 데이터베이스 초기화
```bash
npm run init-db
```

### 3. 서버 시작
```bash
# 개발 모드 (자동 재시작)
npm run dev

# 프로덕션 모드
npm start
```

### 4. 게임 접속
브라우저에서 `http://localhost:3000` 접속

## 📁 프로젝트 구조

```
server/
├── database/           # 데이터베이스 관련
│   ├── connection.js   # DB 연결 관리
│   └── schema.sql      # DB 스키마
├── middleware/         # 미들웨어
│   └── auth.js         # 인증 미들웨어
├── models/            # 데이터 모델
│   └── User.js        # 사용자 모델
├── routes/            # API 라우터
│   ├── auth.js        # 인증 API
│   ├── game.js        # 게임 데이터 API
│   ├── gacha.js       # 뽑기 API
│   └── fusion.js      # 합성 API
├── scripts/           # 유틸리티 스크립트
│   └── init-database.js # DB 초기화
├── websocket/         # WebSocket 서버
│   └── gameSocket.js  # 실시간 게임 소켓
└── server.js          # 메인 서버 파일
```

## 🔗 API 엔드포인트

### 인증 API (`/api/auth`)
- `POST /register` - 회원가입
- `POST /login` - 로그인
- `POST /guest` - 게스트 로그인
- `GET /verify` - 토큰 검증
- `GET /profile` - 사용자 프로필

### 게임 API (`/api/game`)
- `GET /state` - 게임 상태 조회
- `POST /save` - 게임 상태 저장
- `GET /colors` - 색깔 정의 조회
- `POST /expand-inventory` - 인벤토리 확장
- `POST /sell` - 색깔 판매

### 뽑기 API (`/api/gacha`)
- `POST /pull` - 뽑기 실행
- `GET /rates` - 뽑기 확률 조회
- `GET /history` - 뽑기 히스토리

### 합성 API (`/api/fusion`)
- `POST /execute` - 합성 실행
- `GET /materials/:rarity` - 합성 재료 조회
- `GET /info` - 합성 정보
- `GET /history` - 합성 히스토리
- `GET /available` - 합성 가능 개수

## 🔗 WebSocket 연결

### 연결 방법
```javascript
const ws = new WebSocket('ws://localhost:3000');

// 인증
ws.send(JSON.stringify({
    type: 'auth',
    token: 'your-jwt-token'
}));

// 게스트 인증
ws.send(JSON.stringify({
    type: 'guest',
    guestId: 'guest-id'
}));
```

### 메시지 타입
- `ping/pong` - 연결 유지
- `sync_request/sync_response` - 데이터 동기화
- `income_update` - 수익 업데이트
- `inventory_update` - 인벤토리 업데이트

## 🗃️ 데이터베이스

SQLite3를 사용하며 다음 테이블들을 포함합니다:

- `users` - 사용자 정보
- `game_states` - 게임 상태 (붓, 인벤토리 크기 등)
- `color_definitions` - 색깔 마스터 데이터
- `user_inventory` - 사용자 인벤토리
- `gacha_history` - 뽑기 히스토리
- `fusion_history` - 합성 히스토리
- `game_statistics` - 게임 통계

## 🔒 보안 기능

- JWT 기반 인증
- bcrypt 비밀번호 해싱
- Rate limiting (API 요청 제한)
- Helmet.js 보안 헤더
- CORS 설정
- SQL Injection 방지

## 🎮 게임 기능

### 뽑기 시스템
- 4가지 뽑기 타입 (기본, 고급, 프리미엄, 메가)
- 확률 기반 색깔 생성
- 뽑기 타입별 확률 배율

### 합성 시스템
- 같은 등급 3개로 상위 등급 합성
- 성공률 기반 확률적 합성
- 실패 시 재료 소실

### 인벤토리 시스템
- 확장 가능한 인벤토리
- 색깔별 수익률 계산
- 색깔 판매 기능

### 실시간 동기화
- WebSocket 기반 실시간 데이터 동기화
- 다중 디바이스 지원
- 자동 저장 및 복구

## 🔧 개발 도구

### 헬스 체크
```bash
curl http://localhost:3000/api/health
```

### 로그 모니터링
서버 콘솔에서 실시간 로그 확인 가능

### 데이터베이스 관리
SQLite DB 파일: `server/database/game.db`

## 🚀 배포

### 환경 변수
```bash
PORT=3000
NODE_ENV=production
JWT_SECRET=your-secret-key
```

### PM2 배포 (권장)
```bash
npm install -g pm2
pm2 start server.js --name "color-gacha"
pm2 save
pm2 startup
```

## 📊 모니터링

### 서버 상태 확인
- 헬스 체크: `/api/health`
- WebSocket 연결 수 확인
- 데이터베이스 연결 상태

### 로그 파일
- 콘솔 로그를 통한 실시간 모니터링
- 에러 로그 및 요청 로그

## 🤝 기여하기

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 라이선스

MIT License - 자유롭게 사용 가능합니다.

---

🎨 **Color Gacha Server** - 완전한 온라인 색깔 뽑기 게임을 즐겨보세요!