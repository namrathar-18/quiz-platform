export default function QuestionCard({ question, selectedIndex, onSelect, disabled }) {
  const colors = [
    'bg-red-500 hover:bg-red-600',
    'bg-blue-500 hover:bg-blue-600',
    'bg-yellow-500 hover:bg-yellow-600',
    'bg-green-500 hover:bg-green-600',
  ];

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">{question.text}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {question.options.map((option, i) => (
          <button
            key={i}
            disabled={disabled}
            onClick={() => onSelect(i)}
            className={`${colors[i % colors.length]} text-white font-semibold py-4 px-6 rounded-xl text-left transition transform ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-[1.02] active:scale-95'
            } ${selectedIndex === i ? 'ring-4 ring-white ring-offset-2' : ''}`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
