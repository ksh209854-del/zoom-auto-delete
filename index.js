const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const CLIENT_ID = process.env.ZOOM_CLIENT_ID;
const CLIENT_SECRET = process.env.ZOOM_CLIENT_SECRET;
const ACCOUNT_ID = process.env.ZOOM_ACCOUNT_ID;

async function getAccessToken() {
    const auth = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
    const response = await axios.post(
        `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${ACCOUNT_ID}`,
        {},
        { headers: { Authorization: `Basic ${auth}` } }
    );
    return response.data.access_token;
}

app.post('/webhook/recording', async (req, res) => {
    const { event, payload } = req.body;
    if (event === 'recording.completed') {
        const { id, duration } = payload.object;
        console.log(`녹화 완료 확인: ${duration}분`);
        if (duration <= 3) {
            try {
                const token = await getAccessToken();
                await axios.delete(`https://api.zoom.us/v2/meetings/${id}/recordings?action=trash`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                console.log("3분 이하 영상 삭제 성공!");
            } catch (err) {
                console.error("삭제 실패:", err.message);
            }
        }
    }
    res.status(200).send('OK');
});

app.listen(process.env.PORT || 3000);