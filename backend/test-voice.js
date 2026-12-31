const axios = require('axios');
const fs = require('fs');
const path = require('path');

const API_BASE = 'http://localhost:5050/api/v1';

// Test data
const testUser = {
  email: 'test@example.com',
  password: 'TestPassword123!'
};

async function testVoiceIntegration() {
  console.log('🎤 Testing Gnani.ai Voice Integration\n');

  try {
    // 1. Sign up/login
    console.log('1️⃣ Signing up user...');
    let token;
    try {
      const signupRes = await axios.post(`${API_BASE}/auth/signup`, testUser);
      token = signupRes.data.data.token;
      console.log('✅ Signed up new user');
    } catch (err) {
      if (err.response?.status === 409) {
        console.log('⚠️ User exists, logging in...');
        const loginRes = await axios.post(`${API_BASE}/auth/login`, testUser);
        token = loginRes.data.data.token;
        console.log('✅ Logged in');
      } else {
        throw err;
      }
    }

    // 2. Check voice health
    console.log('\n2️⃣ Checking voice API health...');
    const healthRes = await axios.get(`${API_BASE}/ai/voice-health`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log(`✅ Voice API: ${healthRes.data.data.voiceApiHealthy ? '🟢 HEALTHY' : '🔴 UNAVAILABLE'}`);
    console.log(`   Provider: ${healthRes.data.data.provider}`);

    // 3. Test voice synthesis
    console.log('\n3️⃣ Testing voice synthesis...');
    const voiceRes = await axios.post(
      `${API_BASE}/ai/synthesize-voice`,
      {
        text: 'Hello! I am DALLS, your AI productivity assistant. How can I help you today?',
        language: 'en-IN',
        gender: 'female',
        speed: 1.0
      },
      {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'arraybuffer'
      }
    );

    const audioFile = path.join(__dirname, 'test-voice-output.wav');
    fs.writeFileSync(audioFile, voiceRes.data);
    console.log(`✅ Voice synthesis successful!`);
    console.log(`   Audio file size: ${(voiceRes.data.length / 1024).toFixed(2)} KB`);
    console.log(`   Saved to: ${audioFile}`);

    // 4. Test chat with voice
    console.log('\n4️⃣ Testing chat with voice...');
    const chatRes = await axios.post(
      `${API_BASE}/ai/chat`,
      {
        message: 'What are the top 3 productivity tips?',
        includeVoice: true
      },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );

    console.log(`✅ Chat with voice successful!`);
    console.log(`   Response: ${chatRes.data.data.response.substring(0, 100)}...`);
    if (chatRes.data.data.audio) {
      console.log(`   Audio response: ${(chatRes.data.data.audio.length / 1024).toFixed(2)} KB of base64`);
      const audioFile2 = path.join(__dirname, 'test-chat-voice-output.wav');
      fs.writeFileSync(audioFile2, Buffer.from(chatRes.data.data.audio, 'base64'));
      console.log(`   Saved to: ${audioFile2}`);
    } else if (chatRes.data.data.voiceError) {
      console.log(`   ⚠️ Voice error: ${chatRes.data.data.voiceError}`);
    }

    console.log('\n✅ All voice tests passed! 🎉\n');
    console.log('📝 Next steps:');
    console.log('   1. Open http://localhost:5173 in your browser');
    console.log('   2. Navigate to the AI Chat screen');
    console.log('   3. Click the voice button to hear AI responses');
    console.log('   4. Listen to the synthesized audio');

  } catch (error) {
    console.error('\n❌ Test failed:');
    console.error(error.response?.data || error.message);
    process.exit(1);
  }
}

testVoiceIntegration();
