const emailPattern = /([\w.!#$%&'*+/=?^{}|~-]+@[\w-]+(?:\.[\w-]+)+)/iu;

export default function DocumentContactText({ text }: { text: string }) {
  return text.split(emailPattern).map((part, index) =>
    index % 2 === 0 ? part : <span key={index} data-clarity-mask="true">{part}</span>
  );
}
