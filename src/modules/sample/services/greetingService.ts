import { injectable } from "inversify";

export interface GreetingService {
  getGreeting(name?: string): string;
}

@injectable()
export class GreetingServiceImpl implements GreetingService {
  getGreeting(name?: string): string {
    if (!name) {
      return "Hello from the sample module!";
    }

    return `Hello, ${name}!`;
  }
}
