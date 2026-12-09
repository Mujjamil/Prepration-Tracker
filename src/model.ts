export interface CodeExample {
  id: string;
  language: string;
  code: string;
}

export interface Topic {
  id: string;
  number: string;
  title: string;
  starred: boolean;
  done: boolean;
  revise: boolean;
  notes: string;
  examples?: CodeExample[];
}
export interface Section {
  id: string;
  title: string;
  topics: Topic[];
}
export interface Phase {
  id: string;
  title: string;
  sections: Section[];
}
export interface Tracker {
  id: string;
  title: string;
  phases: Phase[];
  lastSection: string;
  theme: string;
}
export const uid = () => crypto.randomUUID();
export const topics = (tracker: Tracker) =>
  tracker.phases.flatMap((p) => p.sections.flatMap((s) => s.topics));
export function progress(tracker: Tracker) {
  const all = topics(tracker),
    done = all.filter((t) => t.done).length;
  return {
    done,
    total: all.length,
    percent: all.length ? Math.round((done / all.length) * 100) : 0,
  };
}
export function blank(title = "Untitled tracker"): Tracker {
  return { id: uid(), title, phases: [], theme: "paper", lastSection: "" };
}
type Curriculum = [string, [string, string[]][]][];
const java: Curriculum = [
  [
    "Java foundations",
    [
      [
        "Core Java",
        [
          "JDK, JRE and JVM",
          "Primitive types and wrappers",
          "Pass by value",
          "Access modifiers",
        ],
      ],
      [
        "Object-oriented programming",
        [
          "Encapsulation and abstraction",
          "Inheritance and composition",
          "Polymorphism",
          "Interfaces and abstract classes",
        ],
      ],
      [
        "Strings",
        [
          "String Constant Pool",
          "Why String objects are immutable",
          "StringBuilder and StringBuffer",
          "equals() and hashCode()",
        ],
      ],
      [
        "Collections and exceptions",
        [
          "List, Set and Map",
          "How HashMap works",
          "Comparable and Comparator",
          "Checked and unchecked exceptions",
          "Try-with-resources",
        ],
      ],
    ],
  ],
  [
    "Backend development",
    [
      [
        "SQL and JDBC",
        [
          "Joins and aggregation",
          "Indexes and query plans",
          "PreparedStatement and ResultSet",
          "Transactions and isolation",
        ],
      ],
      [
        "Spring Boot and JPA",
        [
          "Dependency injection",
          "Spring Boot auto-configuration",
          "Entity relationships",
          "Fetch strategies and the N+1 problem",
        ],
      ],
      [
        "REST APIs",
        [
          "HTTP methods and status codes",
          "Validation and error responses",
          "Pagination and sorting",
        ],
      ],
    ],
  ],
  [
    "Frontend and interviews",
    [
      [
        "Frontend fundamentals",
        [
          "Semantic HTML and CSS layout",
          "JavaScript promises",
          "React state and effects",
        ],
      ],
      [
        "Data structures and algorithms",
        [
          "Arrays and two pointers",
          "Stacks and queues",
          "Trees and graph traversal",
          "Sorting and complexity",
        ],
      ],
    ],
  ],
];
const analytics: Curriculum = [
  [
    "Foundations",
    [
      [
        "Excel",
        ["Formulas and cell references", "Lookup functions", "Pivot tables"],
      ],
      [
        "SQL Basics",
        [
          "SELECT and WHERE",
          "GROUP BY and HAVING",
          "Joins and subqueries",
          "Window functions",
        ],
      ],
      [
        "Statistics",
        [
          "Distributions and sampling",
          "Confidence intervals",
          "Hypothesis testing",
        ],
      ],
    ],
  ],
  [
    "Working with data",
    [
      [
        "Python and pandas",
        [
          "Lists and dictionaries",
          "DataFrames and indexing",
          "Group and merge data",
        ],
      ],
      [
        "Data cleaning",
        [
          "Handle missing values",
          "Identify duplicates and outliers",
          "Validate data types",
        ],
      ],
      [
        "Exploratory analysis",
        ["Profile a dataset", "Explore relationships", "Communicate findings"],
      ],
    ],
  ],
  [
    "Visualization and modeling",
    [
      [
        "Visualization and Power BI",
        [
          "Choose a chart",
          "Build a Power BI data model",
          "DAX measures",
          "Dashboard design",
        ],
      ],
      [
        "Machine learning",
        [
          "Train and test splits",
          "Regression and classification",
          "Cross-validation",
          "Evaluate model performance",
        ],
      ],
    ],
  ],
];
export function template(kind: "java" | "data"): Tracker {
  const t = blank(
    kind === "java" ? "Java Full Stack" : "Data Analytics & Data Science",
  );
  t.theme = kind;
  let n = 0;
  t.phases = (kind === "java" ? java : analytics).map(([title, sections]) => ({
    id: uid(),
    title,
    sections: sections.map(([title, names]) => {
      n++;
      return {
        id: uid(),
        title,
        topics: names.map((title, i) => ({
          id: uid(),
          number: n + "." + (i + 1),
          title,
          done: false,
          revise: false,
          notes: "",
          starred: i === 0,
        })),
      };
    }),
  }));
  t.lastSection = t.phases[0].sections[0].id;
  return t;
}
