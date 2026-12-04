CREATE TABLE demo_report_detail (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    dataset VARCHAR(40) NOT NULL,
    section_name VARCHAR(50) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    query_params JSON NOT NULL,
    payload JSON NOT NULL,
    INDEX ix_report_detail_subject(dataset,subject,section_name,id),
    INDEX ix_report_detail_section(dataset,section_name,id)
);
