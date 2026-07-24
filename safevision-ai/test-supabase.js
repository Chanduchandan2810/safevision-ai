require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function runTests() {
  console.log('--- STARTING SUPABASE DIAGNOSTICS ---');
  
  // 1. Check police stations
  console.log('\n1. Checking police_stations table...');
  const { data: stations, error: stationsErr } = await supabase.from('police_stations').select('*');
  if (stationsErr) console.error('Error fetching stations:', stationsErr.message);
  else {
    console.log(`Found ${stations.length} police stations.`);
    if (stations.length === 0) {
      console.log('Attempting to insert a test station...');
      const { data: newStation, error: insertStationErr } = await supabase.from('police_stations').insert({
        station_name: 'Test Setup Station',
        officer_name: 'Auto Admin',
        email: 'test@example.com',
        phone: '1234',
        address: 'Test',
        district: 'Test',
        state: 'Test'
      }).select().single();
      
      if (insertStationErr) console.error('Failed to insert test station:', insertStationErr.message);
      else console.log('Successfully inserted test station! UUID:', newStation.id);
    }
  }

  // 2. Check storage bucket
  console.log('\n2. Checking storage bucket...');
  const { data: buckets, error: bucketErr } = await supabase.storage.listBuckets();
  if (bucketErr) console.error('Error fetching buckets:', bucketErr.message);
  else {
    const bucket = buckets.find(b => b.name === 'missing-person-images');
    if (!bucket) console.error('Bucket missing-person-images does NOT exist!');
    else console.log('Bucket missing-person-images EXists:', bucket.public ? 'Public' : 'Private');
  }

  // 3. Test missing_persons insert
  console.log('\n3. Testing missing_persons insert...');
  const activeStations = stations && stations.length > 0 ? stations : null;
  
  // Fetch stations again in case one was inserted
  const { data: latestStations } = await supabase.from('police_stations').select('*').limit(1);
  const stationId = latestStations && latestStations.length > 0 ? latestStations[0].id : null;
  
  if (!stationId) {
    console.error('STILL no station ID. Cannot test missing_person insert.');
  } else {
    console.log('Using Station UUID for foreign key test:', stationId);
    const testPayload = {
      full_name: 'Test Diagnosis Person',
      age: 30,
      gender: 'male',
      description: 'Testing insertion pipeline',
      last_seen_location: 'System diagnostic',
      last_seen_date: new Date().toISOString(),
      police_station_id: stationId,
      status: 'missing',
      images: ['https://example.com/test.jpg']
    };
    
    console.log('Sending Payload:', testPayload);
    const { data: mpData, error: mpErr } = await supabase.from('missing_persons').insert(testPayload).select().single();
    if (mpErr) {
      console.error('FAILED TO INSERT MISSING PERSON:', mpErr);
    } else {
      console.log('SUCCESSFULLY INSERTED MISSING PERSON!', 'ID:', mpData.id);
    }
  }
}

runTests().catch(console.error);
