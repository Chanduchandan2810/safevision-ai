require('dotenv').config({ path: '.env.local' });
const { initializeApp } = require('firebase/app');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

async function testFetch() {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, 'admin@gmail.com', '123456');
    const token = await userCredential.user.getIdToken(true);
    
    console.log('Got token. Fetching /api/v1/cameras...');
    const res = await fetch('http://localhost:8000/api/v1/cameras', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log(`Status: ${res.status} ${res.statusText}`);
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

testFetch();
