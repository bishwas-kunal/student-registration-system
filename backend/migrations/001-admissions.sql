CREATE TABLE IF NOT EXISTS admission_cycle (
  id TINYINT PRIMARY KEY, name VARCHAR(100), opens DATE, closes DATE, timezone VARCHAR(100)
) ENGINE=InnoDB;
INSERT IGNORE INTO admission_cycle (id) VALUES (1);
CREATE TABLE IF NOT EXISTS application_drafts (
  user_id INT PRIMARY KEY, fields JSON NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS decision_history (
  id BIGINT PRIMARY KEY AUTO_INCREMENT, registration_id INT NOT NULL, admin_id INT NOT NULL,
  status ENUM('approved','rejected') NOT NULL, remarks VARCHAR(255) NOT NULL,
  decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (registration_id) REFERENCES registrations(id),
  FOREIGN KEY (admin_id) REFERENCES users(id), INDEX (registration_id,id)
) ENGINE=InnoDB;
