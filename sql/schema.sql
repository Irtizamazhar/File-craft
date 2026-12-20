-- Create the database and database user first in Hostinger hPanel.
-- Import this file inside the chosen database using phpMyAdmin or Beekeeper Studio.
-- Files processed by the tools are NEVER stored in this schema. The AI Chatbot Builder stores only the text
-- extracted from documents that a user adds to a chatbot (see the chatbot tables below).
CREATE TABLE IF NOT EXISTS users (
 id CHAR(36) PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL UNIQUE,
 password_hash CHAR(128) NOT NULL,
 password_salt CHAR(32) NOT NULL,
 role ENUM('user','admin') NOT NULL DEFAULT 'user',
 active TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS sessions (
 token_hash CHAR(64) PRIMARY KEY,
 user_id CHAR(36) NOT NULL,
 expires_at DATETIME NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_sessions_user (user_id),
 INDEX idx_sessions_expiry (expires_at),
 CONSTRAINT fk_sessions_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS activity (
 id CHAR(36) PRIMARY KEY,
 user_id CHAR(36) NOT NULL,
 tool VARCHAR(90) NOT NULL,
 status ENUM('client_reported') NOT NULL DEFAULT 'client_reported',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_activity_user_time (user_id,created_at),
 CONSTRAINT fk_activity_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS contact_messages (
 id CHAR(36) PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL,
 message TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_contact_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Plans describe configured capabilities. Paid plans are disabled until payments exist.
CREATE TABLE IF NOT EXISTS subscription_plans (
 id VARCHAR(20) PRIMARY KEY,
 name VARCHAR(40) NOT NULL,
 enabled TINYINT(1) NOT NULL DEFAULT 0,
 max_file_bytes INT UNSIGNED NOT NULL,
 max_task_bytes INT UNSIGNED NOT NULL,
 max_files SMALLINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO subscription_plans (id,name,enabled,max_file_bytes,max_task_bytes,max_files) VALUES
 ('free','Free',1,15728640,47185920,12),
 ('pro','Pro',0,15728640,47185920,12),
 ('business','Business',0,15728640,47185920,12);
CREATE TABLE IF NOT EXISTS subscriptions (
 user_id CHAR(36) PRIMARY KEY,
 plan_id VARCHAR(20) NOT NULL DEFAULT 'free',
 status ENUM('active','cancelled','expired') NOT NULL DEFAULT 'active',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_subscriptions_plan (plan_id,status),
 CONSTRAINT fk_subscription_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
 CONSTRAINT fk_subscription_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI Chatbot Builder. Uploaded files are deleted after text extraction. Only the extracted text chunks, their
-- embeddings and the chat history are stored, and they are deleted with the chatbot or the account.
CREATE TABLE IF NOT EXISTS chatbots (
 id CHAR(36) PRIMARY KEY,
 user_id CHAR(36) NOT NULL,
 name VARCHAR(80) NOT NULL,
 welcome_message VARCHAR(500) NOT NULL,
 primary_color CHAR(7) NOT NULL DEFAULT '#e0374c',
 accent_color CHAR(7) NOT NULL DEFAULT '#151d30',
 logo_data MEDIUMTEXT NULL,
 allowed_sites VARCHAR(2000) NULL,
 status ENUM('draft','published') NOT NULL DEFAULT 'draft',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_chatbots_user (user_id),
 CONSTRAINT fk_chatbots_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS chatbot_branding_preferences (
 chatbot_id CHAR(36) PRIMARY KEY,
 hide_credit TINYINT(1) NOT NULL DEFAULT 0,
 CONSTRAINT fk_chatbot_branding_bot FOREIGN KEY (chatbot_id) REFERENCES chatbots(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS chatbot_uploads (
 id CHAR(36) PRIMARY KEY,
 chatbot_id CHAR(36) NOT NULL,
 file_name VARCHAR(255) NOT NULL,
 file_type ENUM('pdf','docx','txt') NOT NULL,
 size_bytes BIGINT UNSIGNED NOT NULL,
 received_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
 status ENUM('uploading','complete','failed') NOT NULL DEFAULT 'uploading',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_chatbot_uploads_bot (chatbot_id),
 CONSTRAINT fk_chatbot_uploads_bot FOREIGN KEY (chatbot_id) REFERENCES chatbots(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS chatbot_documents (
 id CHAR(36) PRIMARY KEY,
 chatbot_id CHAR(36) NOT NULL,
 file_name VARCHAR(255) NOT NULL,
 file_type ENUM('pdf','docx','txt','web') NOT NULL,
 size_bytes BIGINT UNSIGNED NOT NULL,
 status ENUM('processing','ready','failed') NOT NULL DEFAULT 'processing',
 error VARCHAR(255) NULL,
 chunk_count INT UNSIGNED NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_chatbot_documents_bot (chatbot_id),
 CONSTRAINT fk_chatbot_documents_bot FOREIGN KEY (chatbot_id) REFERENCES chatbots(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS chatbot_chunks (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 document_id CHAR(36) NOT NULL,
 chatbot_id CHAR(36) NOT NULL,
 position INT UNSIGNED NOT NULL,
 content TEXT NOT NULL,
 embedding MEDIUMBLOB NULL,
 INDEX idx_chatbot_chunks_bot (chatbot_id),
 INDEX idx_chatbot_chunks_doc (document_id,position),
 CONSTRAINT fk_chatbot_chunks_doc FOREIGN KEY (document_id) REFERENCES chatbot_documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS chatbot_conversations (
 id CHAR(36) PRIMARY KEY,
 chatbot_id CHAR(36) NOT NULL,
 is_test TINYINT(1) NOT NULL DEFAULT 0,
 message_count INT UNSIGNED NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_message_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_chatbot_conversations_bot (chatbot_id,is_test,last_message_at),
 CONSTRAINT fk_chatbot_conversations_bot FOREIGN KEY (chatbot_id) REFERENCES chatbots(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS chatbot_messages (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 conversation_id CHAR(36) NOT NULL,
 role ENUM('user','assistant') NOT NULL,
 content TEXT NOT NULL,
 answered TINYINT(1) NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_chatbot_messages_conv (conversation_id,id),
 CONSTRAINT fk_chatbot_messages_conv FOREIGN KEY (conversation_id) REFERENCES chatbot_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- One row per AI reply, used for the daily allowance (UTC days). A row is 'pending' while the reply is generated and
-- 'done' once it was saved; failed replies are removed. It belongs to the account, not the chatbot, so deleting a
-- chatbot does not give replies back. No questions or answers are kept here.
CREATE TABLE IF NOT EXISTS chatbot_replies (
 id CHAR(36) PRIMARY KEY,
 user_id CHAR(36) NOT NULL,
 chatbot_id CHAR(36) NOT NULL,
 request_id CHAR(36) NOT NULL,
 day DATE NOT NULL,
 status ENUM('pending','done') NOT NULL DEFAULT 'pending',
 expires_at DATETIME(3) NOT NULL,
 conversation_id CHAR(36) NULL,
 message_id BIGINT UNSIGNED NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_chatbot_replies_request (chatbot_id,request_id),
 INDEX idx_chatbot_replies_day (user_id,day),
 INDEX idx_chatbot_replies_report (day,status),
 CONSTRAINT fk_chatbot_replies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Chrome extensions activated by an account, and the UTC days on which each one was used (no pages or content).
CREATE TABLE IF NOT EXISTS extension_activations (
 user_id CHAR(36) NOT NULL,
 slug VARCHAR(96) NOT NULL,
 PRIMARY KEY (user_id,slug),
 CONSTRAINT fk_extension_activation_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS extension_usage_days (
 day DATE NOT NULL,
 slug VARCHAR(96) NOT NULL,
 user_id CHAR(36) NOT NULL,
 PRIMARY KEY (day,slug,user_id),
 INDEX idx_extension_usage_user (user_id),
 CONSTRAINT fk_extension_usage_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Failed tool runs as daily totals: the tool name only, with no account, file or error details.
CREATE TABLE IF NOT EXISTS tool_failure_days (
 day DATE NOT NULL,
 tool VARCHAR(90) NOT NULL,
 failures INT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (day,tool)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Saved settings of the catalog tools: one row per account and tool, settings only (never files or passwords).
CREATE TABLE IF NOT EXISTS tool_presets (
 user_id CHAR(36) NOT NULL,
 tool_slug VARCHAR(80) NOT NULL,
 options TEXT NOT NULL,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id,tool_slug),
 CONSTRAINT fk_tool_presets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
