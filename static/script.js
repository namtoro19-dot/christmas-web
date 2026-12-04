const text =
` Merry Christmas! 🎄💚`;

let index = 0;
let typing = null;

function showMessage() {
    const tree = document.querySelector(".tree");
    tree.classList.add("clicked");
    setTimeout(() => tree.classList.remove("clicked"), 400);

    const messageDiv = document.getElementById("message");
    messageDiv.style.display = "block";
    messageDiv.innerHTML = "";
    index = 0;

    if (typing) clearInterval(typing);

    typing = setInterval(() => {
        messageDiv.innerHTML += text[index];
        index++;
        if (index >= text.length) clearInterval(typing);
    }, 50);
    const santa = document.getElementById("santa");
    santa.classList.add("show");
}

function createSnowflake() {
    const snowflake = document.createElement("div");
    snowflake.className = "snowflake";
    snowflake.innerHTML = "❄";
    snowflake.style.left = Math.random() * window.innerWidth + "px";
    snowflake.style.animationDuration = (3 + Math.random() * 3) + "s";
    snowflake.style.fontSize = (10 + Math.random() * 20) + "px";
    document.body.appendChild(snowflake);

    setTimeout(() => snowflake.remove(), 6000);
}

setInterval(createSnowflake, 200);                                                //cứ 200ms lại tạo một bông tuyết mới, tạo hiệu ứng tuyết rơi liên
