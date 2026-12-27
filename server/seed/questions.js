const questions = [
  {
    questionText: 'What is the difference between let, const, and var in JavaScript?',
    role: 'Frontend Developer',
    category: 'JavaScript',
    difficulty: 'Beginner',
    expectedAnswer:
      'var is function-scoped and can be redeclared. let and const are block-scoped. let can be reassigned, while const cannot be reassigned.',
    keywords: ['function-scoped', 'block-scoped', 'reassigned', 'redeclared']
  },
  {
    questionText: 'What is a JavaScript closure?',
    role: 'Frontend Developer',
    category: 'JavaScript',
    difficulty: 'Intermediate',
    expectedAnswer:
      'A closure is a function together with access to variables from the scope where that function was created, even after the outer function has finished.',
    keywords: ['function', 'scope', 'variables', 'outer function']
  },
  {
    questionText: 'How does the JavaScript event loop handle asynchronous work?',
    role: 'Frontend Developer',
    category: 'JavaScript',
    difficulty: 'Advanced',
    expectedAnswer:
      'The event loop checks the call stack and moves ready callbacks from queues onto the stack. Promise callbacks use the microtask queue, which is processed before the task queue.',
    keywords: ['call stack', 'event loop', 'microtask', 'callback']
  },
  {
    questionText: 'What is the difference between props and state in React?',
    role: 'Frontend Developer',
    category: 'React',
    difficulty: 'Beginner',
    expectedAnswer:
      'Props are values passed from a parent component and should not be changed by the receiving component. State is data managed inside a component and can change over time.',
    keywords: ['props', 'parent', 'state', 'component', 'change']
  },
  {
    questionText: 'Why should React lists have a key?',
    role: 'Frontend Developer',
    category: 'React',
    difficulty: 'Beginner',
    expectedAnswer:
      'A key gives each list item a stable identity so React can tell which items were added, removed, or changed when it updates the interface.',
    keywords: ['key', 'identity', 'list', 'updated']
  },
  {
    questionText: 'What problem does useEffect solve in a React component?',
    role: 'Frontend Developer',
    category: 'React',
    difficulty: 'Intermediate',
    expectedAnswer:
      'useEffect runs side effects after a component renders, such as fetching data or setting up a subscription. Its dependency list controls when the effect runs again.',
    keywords: ['side effect', 'render', 'dependency', 'fetch']
  },
  {
    questionText: 'What is middleware in Express?',
    role: 'Backend Developer',
    category: 'Node.js',
    difficulty: 'Beginner',
    expectedAnswer:
      'Middleware is a function that runs during the request and response cycle. It can read or change the request, send a response, or call next to continue.',
    keywords: ['request', 'response', 'next', 'function']
  },
  {
    questionText: 'What is the difference between authentication and authorization?',
    role: 'Backend Developer',
    category: 'Node.js',
    difficulty: 'Intermediate',
    expectedAnswer:
      'Authentication checks who a user is. Authorization checks what that authenticated user is allowed to do.',
    keywords: ['authentication', 'who', 'authorization', 'allowed']
  },
  {
    questionText: 'What is an index in MongoDB, and why is it useful?',
    role: 'Backend Developer',
    category: 'MongoDB',
    difficulty: 'Beginner',
    expectedAnswer:
      'An index stores selected field values in a structure MongoDB can search efficiently. It can make reads faster, but uses storage and can make writes slower.',
    keywords: ['index', 'field', 'search', 'reads', 'writes']
  },
  {
    questionText: 'When would you use a MongoDB document reference instead of embedding data?',
    role: 'Backend Developer',
    category: 'MongoDB',
    difficulty: 'Intermediate',
    expectedAnswer:
      'References are useful for related data that is large, shared by many documents, or updated independently. Embedding is useful when related data is usually read together.',
    keywords: ['reference', 'shared', 'independently', 'embedding']
  },
  {
    questionText: 'What does REST mean when designing an HTTP API?',
    role: 'Full Stack Developer',
    category: 'APIs',
    difficulty: 'Beginner',
    expectedAnswer:
      'REST organizes an API around resources and uses standard HTTP methods, such as GET to read, POST to create, PUT or PATCH to update, and DELETE to remove.',
    keywords: ['resources', 'HTTP', 'GET', 'POST', 'DELETE']
  },
  {
    questionText: 'How would you explain a technical project you are proud of?',
    role: 'Full Stack Developer',
    category: 'Behavioral',
    difficulty: 'Beginner',
    expectedAnswer:
      'A clear answer explains the situation or goal, your specific contribution, the actions you took, and the result. Include a lesson learned when relevant.',
    keywords: ['goal', 'contribution', 'actions', 'result']
  },
  {
    questionText: 'What does the strict equality operator (===) check in JavaScript?',
    role: 'Frontend Developer',
    category: 'JavaScript',
    difficulty: 'Beginner',
    expectedAnswer:
      'Strict equality checks whether two values have the same value and the same type without converting either value.',
    keywords: ['value', 'type', 'same', 'convert']
  },
  {
    questionText: 'What is an array in JavaScript?',
    role: 'Frontend Developer',
    category: 'JavaScript',
    difficulty: 'Beginner',
    expectedAnswer:
      'An array is an ordered list of values. Each value can be read or changed using its numeric index.',
    keywords: ['ordered', 'list', 'values', 'index']
  },
  {
    questionText: 'What is a React component?',
    role: 'Frontend Developer',
    category: 'React',
    difficulty: 'Beginner',
    expectedAnswer:
      'A React component is a reusable piece of a user interface. It can receive props and return the UI to display.',
    keywords: ['reusable', 'interface', 'props', 'UI']
  },
  {
    questionText: 'What is JSX in React?',
    role: 'Frontend Developer',
    category: 'React',
    difficulty: 'Beginner',
    expectedAnswer:
      'JSX is a JavaScript syntax extension used to describe UI. It looks similar to HTML but is transformed into JavaScript.',
    keywords: ['JavaScript', 'UI', 'HTML', 'transformed']
  },
  {
    questionText: 'What is Node.js?',
    role: 'Backend Developer',
    category: 'Node.js',
    difficulty: 'Beginner',
    expectedAnswer:
      'Node.js is a JavaScript runtime that uses the V8 engine and lets JavaScript run outside a web browser, including on servers.',
    keywords: ['JavaScript', 'runtime', 'V8', 'server']
  },
  {
    questionText: 'What is npm used for in a Node.js project?',
    role: 'Backend Developer',
    category: 'Node.js',
    difficulty: 'Beginner',
    expectedAnswer:
      'npm is a package manager used to install and manage project packages. It can also run scripts defined in package.json.',
    keywords: ['package manager', 'install', 'packages', 'scripts']
  },
  {
    questionText: 'What is an Express route?',
    role: 'Backend Developer',
    category: 'Express',
    difficulty: 'Beginner',
    expectedAnswer:
      'An Express route connects an HTTP method and URL path to a handler that processes the request and sends a response.',
    keywords: ['HTTP method', 'path', 'handler', 'request', 'response']
  },
  {
    questionText: 'How does Express middleware pass control to another function?',
    role: 'Backend Developer',
    category: 'Express',
    difficulty: 'Beginner',
    expectedAnswer:
      'Middleware calls next() to pass control to the next middleware or route handler when it has not sent a response.',
    keywords: ['middleware', 'next', 'control', 'response']
  },
  {
    questionText: 'What is the difference between a document and a collection in MongoDB?',
    role: 'Backend Developer',
    category: 'MongoDB',
    difficulty: 'Beginner',
    expectedAnswer:
      'A document stores data as fields and values. A collection is a group of related documents.',
    keywords: ['document', 'fields', 'collection', 'group']
  },
  {
    questionText: 'What does a Mongoose schema describe?',
    role: 'Backend Developer',
    category: 'MongoDB',
    difficulty: 'Beginner',
    expectedAnswer:
      'A Mongoose schema describes the fields and types in a document and can define validation rules and defaults.',
    keywords: ['schema', 'fields', 'types', 'validation', 'defaults']
  },
  {
    questionText: 'What is semantic HTML?',
    role: 'Frontend Developer',
    category: 'HTML',
    difficulty: 'Beginner',
    expectedAnswer:
      'Semantic HTML uses elements that describe the meaning and purpose of their content, which helps browsers and assistive tools understand a page.',
    keywords: ['meaning', 'purpose', 'elements', 'assistive']
  },
  {
    questionText: 'Why should an image have an alt attribute in HTML?',
    role: 'Frontend Developer',
    category: 'HTML',
    difficulty: 'Beginner',
    expectedAnswer:
      'The alt attribute provides a text alternative for an image, especially for screen readers or when the image cannot load.',
    keywords: ['text alternative', 'image', 'screen readers', 'load']
  },
  {
    questionText: 'What parts make up the CSS box model?',
    role: 'Frontend Developer',
    category: 'CSS',
    difficulty: 'Beginner',
    expectedAnswer:
      'The CSS box model has content, padding, border, and margin. These parts describe an element’s size and spacing.',
    keywords: ['content', 'padding', 'border', 'margin']
  },
  {
    questionText: 'What is the difference between a CSS class selector and an ID selector?',
    role: 'Frontend Developer',
    category: 'CSS',
    difficulty: 'Beginner',
    expectedAnswer:
      'A class selector can be reused on many elements and starts with a dot. An ID selector is intended to identify one element and starts with a hash.',
    keywords: ['class', 'reused', 'ID', 'one element', 'selector']
  }
];

module.exports = questions;
