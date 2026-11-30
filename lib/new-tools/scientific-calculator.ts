/**
 * Safe expression evaluator for the Scientific Calculator. A tokenizer and a recursive-descent parser evaluate the
 * expression directly: no eval, no new Function. Supported:
 * - numbers (1.5, .5, 2E3 for 2×10³), constants π/pi, e, Ans
 * - + − × ÷ (also - * /), ^ (right-associative), postfix % (÷ 100) and ! (factorial), unary minus, brackets
 * - implicit multiplication: 2π, 3(4+1), (1+2)(3+4), 2sin(30)
 * - sin cos tan asin acos atan sinh cosh tanh log (base 10, or log(x,base)) ln log2 √/sqrt cbrt exp abs root(x,n)
 * Precedence (high to low): postfix ! %, ^, unary minus, × ÷ and implicit multiplication, + −. So -2^2 = -4 and 2^-1 = 0.5.
 */
export type AngleMode='deg'|'rad';
export type CalcResult={ok:true;value:number;text:string}|{ok:false;error:string};

class CalcError extends Error{}

type Token=
  |{type:'num';value:number}
  |{type:'op';value:'+'|'-'|'*'|'/'|'^'|'%'|'!'}
  |{type:'lparen'}|{type:'rparen'}|{type:'comma'}
  |{type:'func';name:string}
  |{type:'const';name:'pi'|'e'|'ans'};

const FUNCTIONS=new Set(['sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','log','ln','log2','sqrt','cbrt','exp','abs','root']);
const CONSTANTS=new Map<string,'pi'|'e'|'ans'>([['pi','pi'],['e','e'],['ans','ans']]);
const OPERATOR_ALIASES:Record<string,'+'|'-'|'*'|'/'|'^'|'%'|'!'>={'+':'+','-':'-','−':'-','–':'-','*':'*','×':'*','·':'*','/':'/','÷':'/','^':'^','%':'%','!':'!'};

export function tokenize(input:string):Token[]{
  const tokens:Token[]=[];
  let i=0;
  while(i<input.length){
    const ch=input[i];
    if(/\s/.test(ch)){i++;continue}
    if(/[0-9.]/.test(ch)){
      const match=/^(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?/.exec(input.slice(i));
      if(!match)throw new CalcError('“'+ch+'” is not a valid number.');
      const text=match[0];
      if(/\..*\./.test(text.split('E')[0]))throw new CalcError('A number has more than one decimal point.');
      const value=Number(text);
      if(!Number.isFinite(value))throw new CalcError('A number is too large.');
      tokens.push({type:'num',value});
      i+=text.length;
      // "1.2.3": the regex stops at the second dot, which would otherwise start a new number.
      if(input[i]==='.')throw new CalcError('A number has more than one decimal point.');
      continue;
    }
    if(OPERATOR_ALIASES[ch]){tokens.push({type:'op',value:OPERATOR_ALIASES[ch]});i++;continue}
    if(ch==='('||ch==='['){tokens.push({type:'lparen'});i++;continue}
    if(ch===')'||ch===']'){tokens.push({type:'rparen'});i++;continue}
    if(ch===','||ch===';'){tokens.push({type:'comma'});i++;continue}
    if(ch==='π'){tokens.push({type:'const',name:'pi'});i++;continue}
    if(ch==='√'){tokens.push({type:'func',name:'sqrt'});i++;continue}
    if(ch==='∛'){tokens.push({type:'func',name:'cbrt'});i++;continue}
    if(/[a-zA-Z]/.test(ch)){
      const word=/^[a-zA-Z]+[0-9]?/.exec(input.slice(i))![0];
      // Longest known name first, so "log2" and "asin" win over "log" and "a".
      let name='';
      for(let length=word.length;length>0;length--){
        const candidate=word.slice(0,length).toLowerCase();
        if(FUNCTIONS.has(candidate)||CONSTANTS.has(candidate)){name=candidate;break}
      }
      if(!name)throw new CalcError('“'+word+'” is not a function or constant this calculator knows.');
      if(FUNCTIONS.has(name))tokens.push({type:'func',name});
      else tokens.push({type:'const',name:CONSTANTS.get(name)!});
      i+=name.length;
      continue;
    }
    throw new CalcError('“'+ch+'” cannot be used in a calculation.');
  }
  return tokens;
}

/** Round-off noise from trigonometry (sin π = 1.2e-16) is shown as zero. */
const snap=(value:number)=>Math.abs(value)<1e-14?0:value;

function factorial(n:number){
  if(!Number.isInteger(n)||n<0||n>170)throw new CalcError('Factorial needs a whole number between 0 and 170.');
  let result=1;
  for(let k=2;k<=n;k++)result*=k;
  return result;
}

function checked(value:number){
  if(Number.isNaN(value))throw new CalcError('The result is not a real number.');
  if(!Number.isFinite(value))throw new CalcError('The result is too large to show.');
  return value;
}

class Parser{
  private pos=0;
  constructor(private tokens:Token[],private angle:AngleMode,private ans:number){}

  parse(){
    if(!this.tokens.length)throw new CalcError('Enter a calculation.');
    const open=this.tokens.filter(t=>t.type==='lparen').length,close=this.tokens.filter(t=>t.type==='rparen').length;
    if(open!==close)throw new CalcError(open>close?`Unbalanced brackets: add ${open-close} closing bracket${open-close>1?'s':''} “)”.`:`Unbalanced brackets: there ${close-open>1?'are':'is'} ${close-open} “)” without a matching “(”.`);
    const value=this.additive();
    if(this.pos<this.tokens.length){
      const token=this.tokens[this.pos];
      throw new CalcError(token.type==='rparen'?'Unbalanced brackets.':token.type==='comma'?'A comma can only separate the inputs of root(x,n) or log(x,base).':'The calculation is not complete or has an unexpected symbol.');
    }
    return checked(value);
  }

  private peek(){return this.tokens[this.pos]}
  private isOp(value:string){const t=this.peek();return t?.type==='op'&&t.value===value}

  private additive():number{
    let value=this.multiplicative();
    while(this.isOp('+')||this.isOp('-')){
      const op=(this.tokens[this.pos++] as {value:string}).value;
      const right=this.multiplicative();
      value=op==='+'?value+right:value-right;
    }
    return value;
  }

  /** Starts a primary value, so "2π" or "3(4)" multiply without a sign. */
  private startsOperand(){
    const t=this.peek();
    return !!t&&(t.type==='num'||t.type==='const'||t.type==='func'||t.type==='lparen');
  }

  private multiplicative():number{
    let value=this.unary();
    for(;;){
      if(this.isOp('*')){this.pos++;value*=this.unary();continue}
      if(this.isOp('/')){
        this.pos++;
        const right=this.unary();
        if(right===0)throw new CalcError('Division by zero is undefined.');
        value/=right;continue;
      }
      if(this.startsOperand()){value*=this.unary();continue}
      return value;
    }
  }

  private unary():number{
    if(this.isOp('-')){this.pos++;return -this.unary()}
    if(this.isOp('+')){this.pos++;return this.unary()}
    return this.power();
  }

  private power():number{
    const base=this.postfix();
    if(this.isOp('^')){
      this.pos++;
      const exponent=this.unary();
      if(base===0&&exponent<0)throw new CalcError('Division by zero is undefined (0 raised to a negative power).');
      const result=Math.pow(base,exponent);
      if(Number.isNaN(result))throw new CalcError('A negative number to a fractional power is not a real number. Use root(x,n) for odd roots of negative numbers.');
      return result;
    }
    return base;
  }

  private postfix():number{
    let value=this.primary();
    while(this.isOp('!')||this.isOp('%')){
      const op=(this.tokens[this.pos++] as {value:string}).value;
      value=op==='!'?factorial(value):value/100;
    }
    return value;
  }

  private primary():number{
    const t=this.peek();
    if(!t)throw new CalcError('The calculation is not complete.');
    if(t.type==='num'){this.pos++;return t.value}
    if(t.type==='const'){this.pos++;return t.name==='pi'?Math.PI:t.name==='e'?Math.E:this.ans}
    if(t.type==='lparen'){
      this.pos++;
      if(this.peek()?.type==='rparen')throw new CalcError('Empty brackets “()” need a value inside.');
      const value=this.additive();
      if(this.peek()?.type!=='rparen')throw new CalcError('Unbalanced brackets.');
      this.pos++;
      return value;
    }
    if(t.type==='func'){
      this.pos++;
      const args=this.arguments(t.name);
      return this.apply(t.name,args);
    }
    if(t.type==='rparen')throw new CalcError(this.tokens[this.pos-1]?.type==='lparen'?'Empty brackets “()” need a value inside.':'Unbalanced brackets.');
    if(t.type==='comma')throw new CalcError('A comma can only separate the inputs of root(x,n) or log(x,base).');
    throw new CalcError(t.value==='!'||t.value==='%'?`“${t.value}” must follow a number.`:`An operator “${t.value==='*'?'×':t.value==='/'?'÷':t.value}” is missing a number.`);
  }

  /** f(a) or f(a,b) with brackets, or f followed by a single value: sin30, √2, √(2). */
  private arguments(name:string):number[]{
    if(this.peek()?.type==='lparen'){
      this.pos++;
      if(this.peek()?.type==='rparen')throw new CalcError(`${label(name)} needs a value inside the brackets.`);
      const args=[this.additive()];
      while(this.peek()?.type==='comma'){this.pos++;args.push(this.additive())}
      if(this.peek()?.type!=='rparen')throw new CalcError('Unbalanced brackets.');
      this.pos++;
      return args;
    }
    if(!this.peek())throw new CalcError(`${label(name)} needs a value.`);
    return [this.unary()];
  }

  private toRadians(x:number){return this.angle==='deg'?x*Math.PI/180:x}
  private fromRadians(x:number){return this.angle==='deg'?x*180/Math.PI:x}

  private apply(name:string,args:number[]):number{
    const expected=name==='root'?2:name==='log'?(args.length===2?2:1):1;
    if(args.length!==expected)throw new CalcError(name==='root'?'root needs two inputs: root(x, n), for example root(27, 3).':`${label(name)} takes one input.`);
    const [x,y]=args;
    switch(name){
      case 'sin':case 'cos':case 'tan':{
        if(this.angle==='deg'){
          // Exact values at multiples of 90° so sin 180° is 0 and tan 90° is reported as undefined.
          const reduced=((x%360)+360)%360;
          if(Number.isInteger(reduced/90)){
            const quarter=reduced/90;
            if(name==='sin')return [0,1,0,-1][quarter];
            if(name==='cos')return [1,0,-1,0][quarter];
            if(quarter%2===1)throw new CalcError(`tan is undefined at ${format(x)}°.`);
            return 0;
          }
        }
        const r=this.toRadians(x);
        if(name==='tan'){
          if(Math.abs(Math.cos(r))<1e-15)throw new CalcError('tan is undefined at this angle.');
          return snap(Math.tan(r));
        }
        return snap(name==='sin'?Math.sin(r):Math.cos(r));
      }
      case 'asin':case 'acos':
        if(x<-1||x>1)throw new CalcError(`${name} needs a value between −1 and 1.`);
        return snap(this.fromRadians(name==='asin'?Math.asin(x):Math.acos(x)));
      case 'atan':return snap(this.fromRadians(Math.atan(x)));
      case 'sinh':return checked(Math.sinh(x));
      case 'cosh':return checked(Math.cosh(x));
      case 'tanh':return Math.tanh(x);
      case 'log':
        if(x<=0)throw new CalcError('A logarithm needs a number greater than zero.');
        if(args.length===2){
          if(y<=0||y===1)throw new CalcError('The base of a logarithm must be greater than zero and not 1.');
          return Math.log(x)/Math.log(y);
        }
        return Math.log10(x);
      case 'ln':
        if(x<=0)throw new CalcError('A logarithm needs a number greater than zero.');
        return Math.log(x);
      case 'log2':
        if(x<=0)throw new CalcError('A logarithm needs a number greater than zero.');
        return Math.log2(x);
      case 'sqrt':
        if(x<0)throw new CalcError('The square root of a negative number is not a real number.');
        return Math.sqrt(x);
      case 'cbrt':return Math.cbrt(x);
      case 'exp':return checked(Math.exp(x));
      case 'abs':return Math.abs(x);
      case 'root':{
        if(!Number.isInteger(y)||y===0)throw new CalcError('The root degree n in root(x, n) must be a whole number other than 0.');
        if(x<0){
          if(y%2===0)throw new CalcError('An even root of a negative number is not a real number.');
          return -Math.pow(-x,1/y);
        }
        return Math.pow(x,1/y);
      }
    }
    throw new CalcError(`${label(name)} is not supported.`);
  }
}

function label(name:string){return name==='sqrt'?'√':name==='cbrt'?'∛':name}

/** Shows a result with up to 12 significant digits, hiding binary floating-point noise (0.1 + 0.2 → 0.3). */
export function format(value:number):string{
  if(!Number.isFinite(value))return String(value);
  if(value===0)return '0';
  const rounded=Number(value.toPrecision(12));
  const abs=Math.abs(rounded);
  if(abs>=1e15||abs<1e-9){
    const [mantissa,exponent]=rounded.toExponential(11).split('e');
    return mantissa.replace(/\.?0+$/,'')+'E'+(exponent.startsWith('+')?exponent.slice(1):exponent);
  }
  return String(rounded);
}

export function evaluate(expression:string,options:{angle?:AngleMode;ans?:number}={}):CalcResult{
  try{
    const value=new Parser(tokenize(expression),options.angle??'deg',options.ans??0).parse();
    const clean=Object.is(value,-0)?0:value;
    return {ok:true,value:clean,text:format(clean)};
  }catch(error){
    if(error instanceof CalcError)return {ok:false,error:error.message};
    return {ok:false,error:'This calculation could not be worked out.'};
  }
}

export type HistoryEntry={expression:string;result:string;value:number};
export const HISTORY_LIMIT=50;

/** Reads a stored history list, dropping anything malformed. */
export function parseHistory(raw:string|null):HistoryEntry[]{
  if(!raw)return [];
  try{
    const data:unknown=JSON.parse(raw);
    if(!Array.isArray(data))return [];
    return data.filter((e):e is HistoryEntry=>!!e&&typeof e==='object'&&typeof (e as HistoryEntry).expression==='string'&&typeof (e as HistoryEntry).result==='string'&&typeof (e as HistoryEntry).value==='number'&&Number.isFinite((e as HistoryEntry).value)&&(e as HistoryEntry).expression.length<=500)
      .slice(0,HISTORY_LIMIT);
  }catch{return []}
}
