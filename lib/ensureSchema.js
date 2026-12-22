import pool from './db.js';

let ready = null;

async function hasColumn(table, column) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [table, column]
  );
  return rows.length > 0;
}

async function run() {
  if (!(await hasColumn('employees', 'remote_attendance'))) {
    await pool.execute(
      'ALTER TABLE employees ADD COLUMN remote_attendance TINYINT(1) NOT NULL DEFAULT 0'
    );
  }

  if (!(await hasColumn('users', 'portal_password'))) {
    await pool.execute(
      'ALTER TABLE users ADD COLUMN portal_password VARCHAR(255) NULL'
    );
  }

  if (!(await hasColumn('intern_fees', 'period_start'))) {
    await pool.execute(
      'ALTER TABLE intern_fees ADD COLUMN period_start DATE NULL, ADD COLUMN period_end DATE NULL'
    );
  }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS task_submissions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      employee_id INT NOT NULL,
      task_id INT NULL,
      title VARCHAR(255) NOT NULL,
      submission_link VARCHAR(800) NULL,
      notes TEXT NULL,
      status ENUM('submitted','reviewed','accepted','revision') NOT NULL DEFAULT 'submitted',
      admin_note TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_sub_employee (employee_id),
      INDEX idx_sub_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await ensureHolidayColumns();

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS employee_documents (
      id INT PRIMARY KEY AUTO_INCREMENT,
      employee_id INT NOT NULL,
      title VARCHAR(255) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      stored_name VARCHAR(255) NOT NULL,
      file_size INT NOT NULL DEFAULT 0,
      uploaded_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_doc_employee (employee_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS portal_requests (
      id INT PRIMARY KEY AUTO_INCREMENT,
      employee_id INT NOT NULL,
      request_type VARCHAR(50) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      details TEXT NULL,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      admin_note TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_req_employee (employee_id),
      INDEX idx_req_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // ── Codeat Infotech Business, Finance, Letterhead, Payroll & CRM Tables (Zero Data Loss) ──
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS courses (
      id INT PRIMARY KEY AUTO_INCREMENT,
      course_name VARCHAR(200) NOT NULL,
      course_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      course_duration VARCHAR(60) NOT NULL,
      description TEXT NULL,
      syllabus TEXT NULL,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const [courseCount] = await pool.execute('SELECT COUNT(*) AS cnt FROM courses');
  if (Number(courseCount[0]?.cnt || 0) === 0) {
    await pool.execute(`
      INSERT INTO courses (course_name, course_price, course_duration, description, status) VALUES
      ('Full Stack Web Development', 45000.00, '6 Months', 'Complete web engineering with React, Next.js, Node.js, MySQL & deployment', 'active'),
      ('Flutter Mobile App Development', 40000.00, '5 Months', 'Cross-platform Android & iOS development with Flutter, Dart & REST APIs', 'active'),
      ('UI/UX & Product Design', 25000.00, '3 Months', 'Figma design systems, prototyping, user research & design handoff', 'active'),
      ('Python & Data Science', 50000.00, '6 Months', 'Python, Pandas, SQL, Machine Learning & analytics projects', 'active')
    `);
  }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS students (
      id INT PRIMARY KEY AUTO_INCREMENT,
      student_code VARCHAR(40) NULL,
      full_name VARCHAR(200) NOT NULL,
      mobile_number VARCHAR(25) NOT NULL,
      email VARCHAR(120) NULL,
      course_id INT NULL,
      user_id INT NULL,
      batch_name VARCHAR(100) NULL,
      total_fees DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      paid_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      pending_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      payment_mode ENUM('Cash', 'UPI', 'Bank', 'Online') NOT NULL DEFAULT 'Cash',
      joining_date DATE NOT NULL,
      address TEXT NULL,
      notes TEXT NULL,
      status ENUM('active', 'inactive', 'completed') NOT NULL DEFAULT 'active',
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_students_course (course_id),
      INDEX idx_students_user (user_id),
      INDEX idx_students_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS student_payments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      student_id INT NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      payment_mode ENUM('Cash', 'UPI', 'Bank', 'Online') NOT NULL DEFAULT 'Cash',
      payment_date DATE NOT NULL,
      transaction_id VARCHAR(120) NULL,
      receipt_number VARCHAR(80) NOT NULL,
      notes TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sp_student (student_id),
      INDEX idx_sp_date (payment_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Safely extend existing projects table with financial columns if missing
  if (!(await hasColumn('projects', 'project_type'))) {
    await pool.execute("ALTER TABLE projects ADD COLUMN project_type VARCHAR(60) NULL DEFAULT 'Software'");
  }
  if (!(await hasColumn('projects', 'received_amount'))) {
    await pool.execute('ALTER TABLE projects ADD COLUMN received_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00');
  }
  if (!(await hasColumn('projects', 'pending_amount'))) {
    await pool.execute('ALTER TABLE projects ADD COLUMN pending_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00');
  }
  if (!(await hasColumn('projects', 'payment_status'))) {
    await pool.execute("ALTER TABLE projects ADD COLUMN payment_status ENUM('Pending','Partial','Completed') NOT NULL DEFAULT 'Pending'");
  }
  if (!(await hasColumn('projects', 'notes'))) {
    await pool.execute('ALTER TABLE projects ADD COLUMN notes TEXT NULL');
  }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS project_payments (
      id INT PRIMARY KEY AUTO_INCREMENT,
      project_id INT NOT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      payment_date DATE NOT NULL,
      payment_mode ENUM('Cash', 'UPI', 'Bank', 'Online') NOT NULL DEFAULT 'Bank',
      milestone VARCHAR(150) NULL,
      transaction_id VARCHAR(120) NULL,
      receipt_number VARCHAR(80) NOT NULL,
      notes TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_pp_project (project_id),
      INDEX idx_pp_date (payment_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS income (
      id INT PRIMARY KEY AUTO_INCREMENT,
      income_type ENUM('Student Fees', 'Intern Fees', 'Project', 'Manual') NOT NULL DEFAULT 'Manual',
      source_id INT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      income_date DATE NOT NULL,
      payment_mode ENUM('Cash', 'UPI', 'Bank', 'Online') NOT NULL DEFAULT 'Bank',
      category VARCHAR(100) NULL,
      description TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_income_date (income_date),
      INDEX idx_income_type (income_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS company_expenses (
      id INT PRIMARY KEY AUTO_INCREMENT,
      expense_type ENUM('Personal', 'Office', 'Project', 'Salary', 'Software', 'Marketing', 'Other') NOT NULL DEFAULT 'Office',
      amount DECIMAL(12, 2) NOT NULL,
      expense_date DATE NOT NULL,
      payment_mode ENUM('Cash', 'UPI', 'Bank', 'Online') NOT NULL DEFAULT 'UPI',
      vendor VARCHAR(150) NULL,
      purpose VARCHAR(500) NULL,
      notes TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ce_date (expense_date),
      INDEX idx_ce_type (expense_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      transaction_type ENUM('Added', 'Withdrawn') NOT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      transaction_date DATE NOT NULL,
      payment_mode ENUM('Cash', 'UPI', 'Bank', 'Online') NOT NULL DEFAULT 'Cash',
      purpose VARCHAR(500) NULL,
      notes TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_wt_date (transaction_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS letterhead_documents (
      id INT PRIMARY KEY AUTO_INCREMENT,
      doc_category VARCHAR(60) NOT NULL,
      sub_type VARCHAR(60) NULL,
      title VARCHAR(255) NOT NULL,
      person_name VARCHAR(200) NULL,
      contact_number VARCHAR(60) NULL,
      doc_date DATE NULL,
      content_html LONGTEXT NOT NULL,
      stamps_json TEXT NULL,
      meta_json TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ld_cat (doc_category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS payroll_records (
      id INT PRIMARY KEY AUTO_INCREMENT,
      employee_id INT NOT NULL,
      month_year VARCHAR(7) NOT NULL,
      basic_salary DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      allowances DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      bonus DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      deductions DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      net_salary DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      working_days INT NOT NULL DEFAULT 26,
      present_days DECIMAL(5, 1) NOT NULL DEFAULT 26.0,
      leave_days DECIMAL(5, 1) NOT NULL DEFAULT 0.0,
      payment_status ENUM('pending', 'paid') NOT NULL DEFAULT 'pending',
      payment_date DATE NULL,
      payment_mode ENUM('Bank', 'UPI', 'Cash', 'Online') NOT NULL DEFAULT 'Bank',
      transaction_ref VARCHAR(120) NULL,
      notes TEXT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_emp_month (employee_id, month_year),
      INDEX idx_pr_month (month_year)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS crm_leads (
      id INT PRIMARY KEY AUTO_INCREMENT,
      lead_type ENUM('Project', 'Student', 'Partnership') NOT NULL DEFAULT 'Project',
      name VARCHAR(200) NOT NULL,
      company_or_college VARCHAR(200) NULL,
      phone VARCHAR(30) NULL,
      email VARCHAR(150) NULL,
      source VARCHAR(80) NULL DEFAULT 'Website',
      stage ENUM('new', 'contacted', 'proposal', 'negotiation', 'won', 'lost') NOT NULL DEFAULT 'new',
      expected_value DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      follow_up_date DATE NULL,
      notes TEXT NULL,
      assigned_to INT NULL,
      converted_id INT NULL,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_lead_stage (stage),
      INDEX idx_lead_type (lead_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function ensureHolidayColumns() {
  const [tables] = await pool.execute(
    `SELECT 1 FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'holidays' LIMIT 1`
  );
  if (!tables.length) return;

  const add = async (column, definition) => {
    if (!(await hasColumn('holidays', column))) {
      await pool.execute(`ALTER TABLE holidays ADD COLUMN ${definition}`);
    }
  };

  await add('title', 'title VARCHAR(150) NULL');
  await add('description', 'description TEXT NULL');
  await add('start_date', 'start_date DATE NULL');
  await add('end_date', 'end_date DATE NULL');
  await add('total_days', 'total_days DECIMAL(5,2) NULL');
  await add('is_optional', 'is_optional TINYINT(1) NOT NULL DEFAULT 0');
  await add('created_by', 'created_by INT NULL');
  await add('updated_at', 'updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  const [legacy] = await pool.execute(
    `SELECT COLUMN_NAME, IS_NULLABLE, COLUMN_TYPE
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'holidays'
       AND COLUMN_NAME IN ('name', 'date')`
  );
  for (const column of legacy) {
    if (column.IS_NULLABLE === 'YES') continue;
    if (column.COLUMN_NAME === 'name') {
      await pool.execute('ALTER TABLE holidays MODIFY name VARCHAR(255) NULL');
    }
    if (column.COLUMN_NAME === 'date') {
      await pool.execute('ALTER TABLE holidays MODIFY `date` DATE NULL');
    }
  }
}

export function ensureSchema() {
  if (!ready) {
    ready = run().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}
