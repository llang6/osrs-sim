export class ChatHelper {

    constructor(div, message=null) {
        this.div = div;

        this.messages = [
            '',
            '',
            '',
            message ? message : ''
        ];

        this.showMessages();
    };

    showMessages() {
        this.div.innerHTML = '<br> &nbsp' + this.messages.join('<br> &nbsp');
    };

    addMessage(message) {
        this.messages.push(message);
        this.messages.shift();
        this.showMessages();
    };

};
