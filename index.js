const express = require('express');
const axios = require('axios');
const crypto = require('crypto'); // 보안 인증을 위해 반드시 필요함
const app = express();
app.use(express.json());

// 1. Zoom URL 검증 처리 (Validate 버튼용)
app.post('/webhook/recording', async (req, res) => {
    // Zoom이 낸 퀴즈(plainToken)를 받아서 암호화해서 돌려주는 과정
    if (req.body.event === 'endpoint.url_validation') {
        const hashForValidate = crypto.createHmac('sha256', process.env.ZOOM_WEBHOOK_SECRET_TOKEN)
            .update(req.body.payload.plainToken)
            .digest('hex');
        
        console.log("Zoom URL 검증 성공!");
        return res.status(200).json({
            plainToken: req.body.payload.plainToken,
            encryptedToken: hashForValidate
        });
    }

    // 2. 3분 이하 녹화본 삭제 로직 (기존 기능)
    if (req.body.event === 'recording.completed') {
        const { id, duration } = req.body.payload.object;
        console.log(`녹화 완료 감지: ${duration}분`);

        if (duration <= 3) {
            try {
                // 토큰 발급 로직
                const auth = Buffer.from(`${process.env.ZOOM_CLIENT_ID}:${process.env.ZOOM_CLIENT_SECRET}`).toString('base64');
                const tokenRes = await axios.post(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${process.env.ZOOM_ACCOUNT_ID}`, {}, {
                    headers: { Authorization: `Basic ${auth}` }
                });
                
                // 삭제 실행
                await axios.delete(`https://api.zoom.us/v2/meetings/${id}/recordings?action=trash`, {
                    headers: { Authorization: `Bearer ${tokenRes.data.access_token}` }
                });
                console.log("3분 이하 영상 삭제 완료");
            } catch (err) {
                console.error("삭제 실패:", err.message);
            }
        }
    }
    res.status(200).send('OK');
});

app.listen(process.env.PORT || 3000);
