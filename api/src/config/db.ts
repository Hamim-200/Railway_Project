import { MongoClient } from 'mongodb';
import 'dotenv/config';

// Either provide a full connection string in MONGODB_URI, or set DB_USER/DB_PASS.
// Credentials are URL-encoded so special characters in passwords are safe.
const defaultUri = `mongodb+srv://${encodeURIComponent(
  process.env.DB_USER ?? ''
)}:${encodeURIComponent(process.env.DB_PASS ?? '')}@cluster0.kqx5dzn.mongodb.net/?retryWrites=true&w=majority`;

const uri = process.env.MONGODB_URI?.trim() || defaultUri;

export const client = new MongoClient(uri, {
  serverSelectionTimeoutMS: 15000,
});

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log('You successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.error(
      '\nFailed to connect to MongoDB.\n' +
        'Check: 1) your IP is allowed in Atlas Network Access, ' +
        '2) the cluster is running (not paused), ' +
        '3) MONGODB_URI / DB_USER / DB_PASS are correct.\n'
    );
    console.dir(err);
    throw err;
  }
}

export const db = client.db('railwayDB');

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
