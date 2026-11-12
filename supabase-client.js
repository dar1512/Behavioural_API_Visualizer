
const SUPABASE_URL =
  "https://azvwztmprcwdpkpetveo.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_JlwLzFSqwo1_rZDU6lJq-Q_Blsbs9_Y";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

window.supabaseClient = supabaseClient;

window.supabaseConnectionTest = async function () {
  const { data, error } = await window.supabaseClient
    .from("types")
    .select("name, category")
    .order("name");

  if (error) {
    console.error("Supabase connection failed:", error);
    return;
  }

  console.table(data);
  console.log("Supabase connection successful.");
};
