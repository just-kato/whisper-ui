-- Add tags column to transcriptions
ALTER TABLE transcriptions ADD COLUMN IF NOT EXISTS tags TEXT[];

-- Add user_id column for authentication
ALTER TABLE transcriptions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Update RLS policy to filter by user_id
DROP POLICY IF EXISTS "Allow all operations on transcriptions" ON transcriptions;

-- Allow users to see only their own transcriptions
CREATE POLICY "Users can view own transcriptions"
ON transcriptions
FOR SELECT
USING (user_id = auth.uid() OR user_id IS NULL);

-- Allow users to insert their own transcriptions
CREATE POLICY "Users can insert own transcriptions"
ON transcriptions
FOR INSERT
WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- Allow users to update their own transcriptions
CREATE POLICY "Users can update own transcriptions"
ON transcriptions
FOR UPDATE
USING (user_id = auth.uid() OR user_id IS NULL);

-- Allow users to delete their own transcriptions
CREATE POLICY "Users can delete own transcriptions"
ON transcriptions
FOR DELETE
USING (user_id = auth.uid() OR user_id IS NULL);