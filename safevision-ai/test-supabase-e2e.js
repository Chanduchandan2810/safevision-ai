require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function runTests() {
  console.log('--- STARTING SUPABASE FULL PIPELINE DIAGNOSTICS ---');
  
  // 1. Check police stations
  const { data: stations } = await supabase.from('police_stations').select('id').limit(1);
  const stationId = stations && stations.length > 0 ? stations[0].id : null;
  
  if (!stationId) {
    console.error('STILL no station ID. Cannot test missing_person insert.');
    return;
  }
  
  console.log('1. Using Station UUID:', stationId);

  // 2. Test Storage Upload
  console.log('\n2. Testing Storage Upload to missing-person-images bucket...');
  const tmpFilePath = path.join(__dirname, 'test-image.txt');
  fs.writeFileSync(tmpFilePath, 'Test fake image content');
  const fileContent = fs.readFileSync(tmpFilePath);
  
  const testPersonId = `tmp_${Date.now()}`;
  const uploadPath = `${testPersonId}/${Date.now()}-test-image.txt`;
  
  const { data: uploadData, error: uploadErr } = await supabase.storage
    .from('missing-person-images')
    .upload(uploadPath, fileContent, {
      contentType: 'text/plain',
      upsert: false
    });
    
  if (uploadErr) {
    console.error('UPLOAD RESPONSE ERROR:', uploadErr);
    fs.unlinkSync(tmpFilePath);
    return;
  }
  
  console.log('UPLOAD RESPONSE DATA:', uploadData);
  
  const { data: urlData } = supabase.storage.from('missing-person-images').getPublicUrl(uploadData.path);
  console.log('RETURNED PUBLIC URL:', urlData.publicUrl);
  
  fs.unlinkSync(tmpFilePath);

  // 3. Test Database Insert
  console.log('\n3. Testing Database Insert for missing_persons...');
  const testPayload = {
    full_name: 'Pipeline E2E Test',
    age: 25,
    gender: 'female',
    description: 'Bucket and UI testing payload',
    last_seen_location: 'Upload Verification Checkpoint',
    last_seen_date: new Date().toISOString(),
    police_station_id: stationId,
    status: 'missing',
    images: [urlData.publicUrl]
  };
  
  console.log('INSERT PAYLOAD:', testPayload);
  
  const { data: insertResponse, error: insertError } = await supabase
    .from('missing_persons')
    .insert(testPayload)
    .select()
    .single();
    
  if (insertError) {
    console.error('INSERT RESPONSE ERROR:', insertError);
  } else {
    console.log('FINAL STORED RECORD:', insertResponse);
  }
}

runTests().catch(console.error);
