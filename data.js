/**
 * data.js
 * Data Layer for University Past Papers Hub
 * Separates initial repository records and PDF generation helpers from UI logic.
 */

const INITIAL_PAPERS = [
  {
    id: "paper-101",
    courseCode: "SWE-312",
    courseTitle: "Software Construction and Development",
    department: "Software Engineering",
    semester: "6th",
    examType: "Midterm",
    year: "2025",
    uploadedBy: "CR",
    status: "approved",
    questions: [
      "Q1. Explain modularity and separation of concerns with a practical coding example.",
      "Q2. Compare coupling and cohesion. Why is low coupling preferred in software construction?",
      "Q3. Draw a Class Diagram and Sequence Diagram for a University Past Papers System."
    ]
  },
  {
    id: "paper-102",
    courseCode: "SWE-314",
    courseTitle: "Software Project Management",
    department: "Software Engineering",
    semester: "6th",
    examType: "Final",
    year: "2025",
    uploadedBy: "CR",
    status: "approved",
    questions: [
      "Q1. Differentiate between Agile Scrum and Waterfall models for mid-sized student projects.",
      "Q2. Construct a Work Breakdown Structure (WBS) for an online examination portal.",
      "Q3. Explain Risk Identification and Mitigation strategies in software projects."
    ]
  },
  {
    id: "paper-103",
    courseCode: "SWE-308",
    courseTitle: "Information Security",
    department: "Software Engineering",
    semester: "6th",
    examType: "Midterm",
    year: "2026",
    uploadedBy: "CR",
    status: "approved",
    questions: [
      "Q1. Define the CIA Triad (Confidentiality, Integrity, Availability) with examples.",
      "Q2. Explain SQL Injection and how parameterized queries prevent it.",
      "Q3. Compare symmetric and asymmetric encryption algorithms."
    ]
  },
  {
    id: "paper-104",
    courseCode: "SWE-204",
    courseTitle: "Database Management Systems",
    department: "Software Engineering",
    semester: "4th",
    examType: "Final",
    year: "2024",
    uploadedBy: "CR",
    status: "approved",
    questions: [
      "Q1. Normalize the given unnormalized relation up to Third Normal Form (3NF).",
      "Q2. Write SQL queries using INNER JOIN, GROUP BY, and HAVING clauses.",
      "Q3. Explain ACID properties in database transaction management."
    ]
  },
  {
    id: "paper-105",
    courseCode: "SWE-201",
    courseTitle: "Object-Oriented Programming in Java",
    department: "Software Engineering",
    semester: "3rd",
    examType: "Midterm",
    year: "2024",
    uploadedBy: "CR",
    status: "approved",
    questions: [
      "Q1. Differentiate between method overloading and method overriding in Java.",
      "Q2. Explain abstraction using interfaces and abstract classes.",
      "Q3. Write a Java program demonstrating custom exception handling."
    ]
  },
  {
    id: "paper-106",
    courseCode: "SWE-310",
    courseTitle: "Web Engineering",
    department: "Software Engineering",
    semester: "5th",
    examType: "Quiz",
    year: "2025",
    uploadedBy: "Student Contributor",
    status: "pending",
    questions: [
      "Q1. Explain RESTful API methods (GET, POST, PUT, DELETE).",
      "Q2. How does client-side form validation improve user experience and security?"
    ]
  }
];

/**
 * Generates a valid downloadable PDF Blob URL for preloaded sample papers
 * so Preview and Download buttons work seamlessly without external servers.
 *
 * @param {Object} paper - Past paper metadata object
 * @returns {string} Object URL pointing to a valid generated PDF file
 */
function createSamplePdfUrl(paper) {
  const lines = [
    "UNIVERSITY OF SINDH, JAMSHORO - FACULTY OF ENGINEERING & TECHNOLOGY",
    `Department: ${paper.department}`,
    `Course: ${paper.courseCode} - ${paper.courseTitle}`,
    `Semester: ${paper.semester} | Exam: ${paper.examType} | Year: ${paper.year}`,
    "--------------------------------------------------------------------",
    ...(paper.questions || ["Q1. Sample examination question paper content."])
  ];

  const escapePdfText = (text) =>
    text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  let textCommands = "BT\n/F1 11 Tf\n45 770 Td\n16 TL\n";
  lines.forEach((line, index) => {
    textCommands += index === 0 ? `(${escapePdfText(line)}) Tj\n` : `T* (${escapePdfText(line)}) Tj\n`;
  });
  textCommands += "ET";

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 820] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${textCommands.length} >> stream\n${textCommands}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj"
  ];

  let pdfContent = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((obj) => {
    offsets.push(pdfContent.length);
    pdfContent += obj + "\n";
  });

  const xrefStart = pdfContent.length;
  pdfContent += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdfContent += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdfContent += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdfContent], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}