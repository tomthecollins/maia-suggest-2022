// Programmatically construct list of vocal samples.
let vocalSamples = []
const baseUrl = "https://tomcollinsresearch.net/mc/ex/src/instrument/vocal_samples/"
let aIncrement = 0
for (let i = 0; i < 20; i++){
  const name = "alex" + aIncrement
  const folder = "alex_vocals"
  const subfolder = "G-Zone_SampleRNN_generated_ep28"
  vocalSamples.push({
    "name": name,
    "url": baseUrl + "/" + folder + "/" + subfolder + "/" + "_e=28(" + i + ")_t=0.95.wav"
  })
  aIncrement++
}
let jIncrement = 0
for (let i = 0; i < 10; i++){
  const name = "jem" + jIncrement
  const folder = "jem_vocals"
  const subfolder = "Jem_lstm_ep55"
  vocalSamples.push({
    "name": name,
    "url": baseUrl + "/" + folder + "/" + subfolder + "/" + "_e=55(" + i + ")_t=0.95.wav"
  })
  jIncrement++
}
for (let i = 0; i < 10; i++){
  const name = "jem" + jIncrement
  const folder = "jem_vocals"
  const subfolder = "Jem_lstm_ep55_lowertemp"
  vocalSamples.push({
    "name": name,
    "url": baseUrl + "/" + folder + "/" + subfolder + "/" + "_e=55(" + i + ")_t=0.85.wav"
  })
  jIncrement++
}
vocalSamples = vocalSamples.slice(0, 40)


const propDefaults = {
  "volume": {
    // "values": [-10],
    "values": [-30, -20, -15, -10, -5],
    "useSet": true,
    "description": "Blah blah."
  },
  "fadeIn": {
    "values": [0.02],
    // "values": [0, 0.02, 0.05],
    "useSet": false,
    "description": "Blah blah."
  },
  "fadeOut": {
    // "values": [0.1],
    "values": [0.05, 0.1, 0.5],
    "useSet": false,
    "description": "Blah blah."
  },
  "startOffset": {
    // "values": [0],
    "values": [0, 0.7, 1.6],
    "useSet": false,
    "description": "Blah blah."
  },
  "pan": {
    // "values": [-1],
    "values": [-1, -0.5, 0, 0.5, 1],
    "useSet": false,
    "description": "Blah blah."
  },
  "detune": {
    // "values": [0],
    "values": [-300, -200, -100, 0, 100, 200, 300],
    "useSet": true,
    "description": "Blah blah."
  },
  "playbackRate": {
    // "values": [1],
    "values": [1/2, 3/4, 1, 4/3, 2/1],
    "useSet": true,
    "description": "Blah blah."
  },
  "duration": {
    // "values": [1],
    "values": [0.25, 0.5, 1, 2, 4],
    "useSet": false,
    "description": "Blah blah."
  },
  "mapToMnn": {
    // "values": [36],
    "values": [36, 37, 38, 39, 40, 41, 42],
    "useSet": false,
    "description": "Blah blah."
  }
}


class VisClient {
  constructor(){
    // Search stuff
    this.searchDoc
    // document.forms["subForm"].addEventListener("submit", this.search.bind(this))
    
    this.pairingMnn = 36

    // Set up the network/graph visualisation but keep it blank for now.
    this.sketch = new p5(this.load_sketch.bind(this), "vis")

    // Set up for visualisation controls, these are anchor tags so we need to prevent the click action
    const visControls = document.getElementsByClassName('vis-control')
    for(let i = 0; i < visControls.length; i++) {
      visControls[i].addEventListener("click", function(e) {
        e.preventDefault()
      })
    }
  }


  // Adapted from https://openprocessing.org/sketch/387531
  load_sketch(p){
    console.log("this:", this)
    const self = this

    // Sketch variables
    let bobCount = 0// Object.keys(sd).length //5 //100
    let bobs = []
    // SoundPreview (v similar to NoteEditor class)
    let sp, currBob

    let mouseClick
    
    p.setup = function(){
      let visWindowWidth = document.getElementById('visWindow').clientWidth
      document.getElementById("vis").style.display = "none"
      // document.getElementById("visNavControls").style.display = "none"
      // document.getElementById("visSystemControls").style.display = "none"

      p.createCanvas(visWindowWidth, 300)
      
      mouseClick = p.createVector(0, 0)
      
      load_graph()
      
      // Note editor
      sp = new SoundPreview()
      // sp.draw()
    }


    p.windowResized = function() {
      let visWindowWidth = document.getElementById('visWindow').clientWidth
      p.resizeCanvas(visWindowWidth, 300)
    }


    p.draw = function(){
      if (p.frameCount === 2){
        console.log("p.frameRate():", p.frameRate())
      }

      p.background(0, 20, 30)

      bobs.forEach(function(bob){
        bob.move()
        bob.keepInBounds()
        bob.draw()
      })
      
      if (currBob){
        currBob.highlight()
      }

      // cubes.forEach(function(cube){
      //   cube.display()
      // })

      // bobs[0].highlight()
      // highlight_mouse_click()
      
      sp.draw()
      
    }


    function load_graph(){
      const self = this
      console.log("self:", self)

      // Show element on page.
      document.getElementById("vis").style.display = "block"
      // document.getElementById("visNavControls").style.display = "grid"
      // document.getElementById("visSystemControls").style.display = "grid"

      // Wipe out previous bobs and create new ones.
      bobCount = vocalSamples.length
      bobs = []
      vocalSamples.forEach(function(vs){
        // console.log("key:", key)
        // console.log("sd[key].pos:", sd[key].pos)
        bobs.push(
          new Bob(
            vs.name,
            vs.url,
            p.width*p.random(),
            p.height*p.random(),
            p.random(0.025, 0.1)
            // p.random(0.5, 2.0)
          )
        )
      })
    }


    class Bob {
      constructor(_name, _url, _x, _y, _speed){
        const self = this
        this.name = _name
        this.url = _url
        this.proximityBobs = []
        this.pos = p.createVector(_x, _y)
        // console.log("this.pos:", this.pos)
        // Change direction to zero temporarily to help w debugging.
        // this.dir = p.createVector()
        this.dir = p.createVector(p.random(), p.random()).normalize()
        this.moving = true
        // Change speed to zero temporarily to help w debugging.
        // this.speed = 0
        this.speed = _speed
        // console.log("speed:", this.speed)

        // Set up a label for use as a texture in show_label().
        // this.label = p.createGraphics(
        //   this.name.length*20,
        //   40
        // )
        // // console.log("this.name:", this.name)
        // // console.log("this.label.width/2:", this.label.width/2)
        // this.label.textSize(18)
        // this.label.textAlign(p.CENTER, p.CENTER)
        // this.label.clear()
        // // this.label.background(110)
        // this.label.fill(255)
        // this.label.text(this.name, this.label.width/2, this.label.height/2)
        
        // Tone.js GrainPlayer
        const param = { "url": self.url }
        Object.keys(propDefaults).forEach(function(k){
          param[k] = mu.choose_one(propDefaults[k].values)
        })
        const panner = new Tone.Panner(param["pan"])
        const gainNode = new Tone.Gain(0).toDestination()
        panner.connect(gainNode)

        self.gp = {
          "player": new Tone.GrainPlayer(
            self.url,
            function(){
              console.log("Loaded " + _name + ".")

              Object.keys(propDefaults)
                .forEach(function(k){
                if (propDefaults[k].useSet){
                  const useSet = {}
                  useSet[k] = param[k]
                  self.gp.player.set(useSet)
                }
              })

              self.gp.player.connect(panner)

            }
          ),
          "panner": panner,
          "gainNode": gainNode,
          "param": param
        }
      }


      move(){
        if (this.moving){
          this.pos.x += this.dir.x*this.speed
          this.pos.y += this.dir.y*this.speed
        }
      }


      keepInBounds(){
        if (this.pos.x < 0){
          this.pos.x = 0
          this.dir.x *= -1
          // createCubePattern(this.pos, ["y", "z"])
        } else if (this.pos.x > p.width){
          this.pos.x = p.width
          this.dir.x *= -1
          // createCubePattern(this.pos, ["y", "z"])
        }

        if (this.pos.y < 0){
          this.pos.y = 0
          this.dir.y *= -1
          // createCubePattern(this.pos, ["x", "z"])
        } else if (this.pos.y > p.height){
          this.pos.y = p.height
          this.dir.y *= -1
          // createCubePattern(this.pos, ["x", "z"])
        }
      }


      draw(){
        const self = this
        // const proximityBobs = this.getNeighbors(120)

        if (self.proximityBobs.length > 0){
          // console.log("proximityBobs:", proximityBobs)
          const blendValue = p.constrain(
            p.map(self.proximityBobs.length, 0, 6, 0.0, 1.0),
            0.0, 1.0
          )
          const smallColor = p.color(0, 255, 255, 100)
          const bigColor = p.color(255, 0, 0, 100)
          const currentColor = p.lerpColor(smallColor, bigColor, blendValue)
          // console.log("currentColor:", currentColor)
        }

        p.fill(255)
        p.stroke(255)
        p.strokeWeight(5)
        p.point(
          self.pos.x,
          self.pos.y
        )
        
        p.noStroke()
        p.textAlign(p.CENTER, p.CENTER)
        p.text(
          self.name,
          self.pos.x,
          self.pos.y - 10
        )

        // Bobs with too many neighbours slow down, otherwise speed it up
        if (self.proximityBobs.length > 2){
          self.speed *= 0.97
        } else {
          self.speed *= 1.01
        }
        self.speed = p.max(0.025, p.min(self.speed, 0.6))
        // self.speed = p.max(0.25, p.min(self.speed, 6))
      }


      toggle_moving(){
        this.moving = !this.moving
      }
      
      
      highlight(){
        p.fill(75, 230, 230)
        p.ellipseMode(p.CENTER)
        p.ellipse(this.pos.x, this.pos.y, 15)
      }
    }
    
    
    class SoundPreview {
      constructor(){
        const self = this
        this.x = 16
        this.y = 16
        this.w = 3*p.width/4 - 2*this.x
        this.h = p.height - 2*this.y
        this.state = "hidden"
        this.fields = {}
        this.create_field("volume", propDefaults["volume"], 10, 10)
        this.create_field("fadeIn", propDefaults["fadeIn"], 10, 30)
        this.create_field("fadeOut", propDefaults["fadeOut"], 10, 50)
        this.create_field("startOffset", propDefaults["startOffset"], 10, 70)
        this.create_field("pan", propDefaults["pan"], 10, 90)
        this.create_field("detune", propDefaults["detune"], 10, 110)
        this.create_field("playbackRate", propDefaults["playbackRate"], 10, 130)
        this.create_field("duration", propDefaults["duration"], 10, 170)
        this.playBtn = p.createButton("Sound preview")
        this.playBtn.position(62, 178)
        this.playBtn.mousePressed(function(){
          if (currBob.gp.player.state !== "started"){
            console.log("currBob.gp:", currBob.gp)
            
            
            
            const fadeIn = currBob.gp.param.fadeIn
            const fadeOut = currBob.gp.param.fadeOut
            const duration = currBob.gp.param.duration
            // Fade-in and start the sound.
            currBob.gp.gainNode.gain.rampTo(1, fadeIn)
            currBob.gp.player.start(
              Tone.now(), currBob.gp.param.startOffset
            )

            // Fade-out and stop the sound.
            currBob.gp.gainNode.gain.rampTo(0, fadeOut, "+" + duration)
            currBob.gp.player.stop("+" + (duration + fadeOut))
            
            
            
          }
          else {
            currBob.gp.gainNode.gain.rampTo(0, 0.5)
            currBob.gp.player.stop("+0.5")
          }
        })
        
        this.create_field("mapToMnn", propDefaults["mapToMnn"], 10, 210)
        this.mapBtn = p.createButton("Map to MIDI note")
        this.mapBtn.position(62, 218)
        this.mapBtn.mousePressed(function(){
          console.log("self.fields['mapToMnn'].value():", self.fields["mapToMnn"].value())
          myClient.pair_sound_with_mnn(
            {
              "url": currBob.url,
              "volume": self.fields["volume"].value(),
              "fadeIn": self.fields["fadeIn"].value(),
              "fadeOut": self.fields["fadeOut"].value(),
              "startOffset": self.fields["startOffset"].value(),
              "pan": self.fields["pan"].value(),
              "detune": self.fields["detune"].value(),
              "playbackRate": self.fields["playbackRate"].value()
              // ...
            },
            parseInt(self.fields["mapToMnn"].value())
          )
          // self.pairingMnn++
        })
      }
      
      
      create_field(name, obj, x, y){
        const self = this
        
        let prevValue = p.random(obj.values)
        if (currBob && currBob.gp && currBob.gp.param && currBob.gp.param[name] !== undefined){
          prevValue = currBob.gp.param[name]
        }
        self.fields[name] = p.createInput("" + prevValue)
        self.fields[name].position(self.x + x, self.y + y)
        self.fields[name].size("40")

        self.fields[name].input(function(){
          // Obtain current value from the field.
          const currVal = parseFloat(self.fields[name].value())
          console.log("currVal:", currVal)
          if (isNaN(currVal)){
            return
          }
          if (currBob && currBob.gp && currBob.gp.param && currBob.gp.param[name] !== undefined){
            // Store and apply current value.
            currBob.gp.param[name] = currVal
            if (obj["useSet"]){
              const setObj = {}
              setObj[name] = currVal
              currBob.gp.player.set(setObj)
            }
            else if (name === "pan"){
              currBob.gp.panner.set({ "pan": currVal })
            }
          }
        })
        
        self.fields[name].elt.style.display = "none"
      }
      
      
      set_field_value(name){
        const self = this
        if (currBob && currBob.gp && currBob.gp.param && currBob.gp.param[name] !== undefined){
          self.fields[name].value(currBob.gp.param[name])
        }
      }
      
      
      draw(){
        if (this.state === "visible"){
          p.fill(123, 32, 45)
          p.rect(this.x, this.y, this.w, this.h)
          p.textAlign(p.LEFT, p.BOTTOM)
          p.textSize(12)
          p.noStroke()
          p.fill(255)
          
          this.set_field_value("volume")
          this.fields.volume.elt.style.display = "block"
          p.text("Volume", this.x + 55, this.y + 27)
          
          this.set_field_value("fadeIn")
          this.fields.fadeIn.elt.style.display = "block"
          p.text("Fade in", this.x + 55, this.y + 47)
          
          this.set_field_value("fadeOut")
          this.fields.fadeOut.elt.style.display = "block"
          p.text("Fade out", this.x + 55, this.y + 67)
          
          this.set_field_value("startOffset")
          this.fields.startOffset.elt.style.display = "block"
          p.text("Start offset", this.x + 55, this.y + 87)
          
          this.set_field_value("pan")
          this.fields.pan.elt.style.display = "block"
          p.text("Pan", this.x + 55, this.y + 107)
          
          this.set_field_value("detune")
          this.fields.detune.elt.style.display = "block"
          p.text("Detune", this.x + 55, this.y + 127)
          
          this.set_field_value("playbackRate")
          this.fields.playbackRate.elt.style.display = "block"
          p.text("Playback rate", this.x + 55, this.y + 147)
          
          this.set_field_value("duration")
          this.fields.duration.elt.style.display = "block"
          this.playBtn.elt.style.display = "block"
          // p.text("Blah blah blah blah blah", this.x + 47, this.y + 187)
          
          this.set_field_value("mapToMnn")
          this.fields.mapToMnn.elt.style.display = "block"
          this.mapBtn.elt.style.display = "block"
          // p.text("Blah blah blah blah blah", this.x + 47, this.y + 207)
          
        }
        else if (this.state === "hidden"){
          this.fields.volume.elt.style.display = "none"
          this.fields.fadeIn.elt.style.display = "none"
          this.fields.fadeOut.elt.style.display = "none"
          this.fields.startOffset.elt.style.display = "none"
          this.fields.pan.elt.style.display = "none"
          this.fields.detune.elt.style.display = "none"
          this.fields.playbackRate.elt.style.display = "none"
          this.fields.duration.elt.style.display = "none"
          this.playBtn.elt.style.display = "none"
          this.fields.mapToMnn.elt.style.display = "none"
          this.mapBtn.elt.style.display = "none"
        }
      }
      
      
      touch_check(){
        return p.mouseX >= this.x &&
          p.mouseX <= this.x + this.w &&
          p.mouseY >= this.y &&
          p.mouseY <= this.y + this.h
      }
      
    }


    // Initializes camera controls.
    p.touchStarted = function(){
      if (Tone.context.state !== "running"){
        Tone.start()
      }
      if (
        p.mouseX < 0 || p.mouseX > p.width ||
        p.mouseY < 0 || p.mouseY > p.height
      ){
        return
      }

      if (event.target.tagName.toUpperCase() == 'CANVAS') {
        // This is a bit backwards, but if user is clicking INSIDE the canvas, then prevent the default.
        // Without this the rest of the app (e.g. login form) breaks.
        event.preventDefault() // this causes input to not be selectable
      }
      
      if (p.mouseY > 60){
        mouseClick.set(p.mouseX, p.mouseY)
        
        if (sp.state === "hidden"){
          const distances = bobs.map(function(b){
            return b.pos.dist(mouseClick)
          })
          console.log("distances:", distances)
          const ma = mu.min_argmin(distances)
          console.log("ma:", ma)
          console.log("bobs[ma[1]]:", bobs[ma[1]])
          currBob = bobs[ma[1]]
          sp.state = "visible"
          p.noLoop()
        }
        else if (sp.state === "visible"){
          if (!sp.touch_check()){
            sp.state = "hidden"
            p.loop()
          }
        }
        // sp.draw()
      }
    }
    
    
    //  //  //  //  //  //  //  //
    //  // Button controls  //  //
    //  //  //  //  //  //  //  //

    //  //  //  //  //  //  //  //  //  //  //
    // System buttons - share, settings, help
    // btnHelp.addEventListener('mouseup', e => {
    //   alert("Help icon, which will bring up a semi-transparent overlay explaining a bit about the visualisation and what the buttons do.")
    // })

    // btnAnnotate.addEventListener('mouseup', e => {
    //   alert("Pen/eraser icon will toggle behaviour of 1-finger touch, altering it from bringing up external links menu to annotating (pen) or deleting (eraser) a graph node. Worth noting that deleting graph nodes can cause a chain reaction of deletions. We will ask a user to confirm each deletion, and warn them (for simplicity) that any associated annotations will be deleted, and it's a non-reversible action.")
    // })

    // btnShare.addEventListener('mouseup', e => {
    //   alert("Share/social icon will bring up either the opportunity to save the current vis to an image file that should be easy to drop in someone's social media, or the opportunity to email-invite other uses to join a live social/collaborative search.")
    // })

    // btnSettings.addEventListener('mouseup', e => {
    //   alert("Settings icon will bring up a semi-transparent overlay providing some search/visualisation settings/options, and explaining them: For any query, limit the number of results returned. Can be a slider from 10 to 500, say, in increments of 10; Mutually exclusive sampling options: Top n most mainstream; Top n most obscure; Random sample; Random sample with seed (allow three-digit seed)")
    // })

    btnPlayPause.addEventListener('mouseup', e => {
      // toggle the play/pause icon
      bobs.forEach(function(b){
        b.toggle_moving()
      })
      btnPlayPause.classList.toggle('vis-control--animation-play-active')
      btnPlayPause.classList.toggle('vis-control--animation-pause-active')
    })

    //  End system buttons

    // btnZoomIn.addEventListener('mouseup', e => {
    //   // "Smooth" zooming
    //   cameraZoom += 1
    //   for(var i = 0; i < 49; i++) {
    //     setTimeout(function(){
    //       cameraZoom += 1
    //     }, 60)
    //   }
    // })

    // btnZoomOut.addEventListener('mouseup', e => {
    //   // "Smooth" zooming
    //   cameraZoom -= 1
    //   for(var i = 0; i < 49; i++) {
    //     setTimeout(function(){
    //       cameraZoom -= 1
    //     }, 60)
    //   }
    // })

    // btnPanUp.addEventListener('mouseup', e => {
    //   cameraPos.y += 1
    //   for(var i = 0; i < 49; i++) {
    //     setTimeout(function(){
    //       cameraPos.y += 1
    //     }, 60)
    //   }
    // })

    // btnPanDown.addEventListener('mouseup', e => {
    //   cameraPos.y -= 1
    //   for(var i = 0; i < 49; i++) {
    //     setTimeout(function(){
    //       cameraPos.y -= 1
    //     }, 60)
    //   }
    // })

    // btnPanLeft.addEventListener('mouseup', e => {
    //   cameraPos.x += 1
    //   for(var i = 0; i < 49; i++) {
    //     setTimeout(function(){
    //       cameraPos.x += 1
    //     }, 60)
    //   }
    // })

    // btnPanRight.addEventListener('mouseup', e => {
    //   cameraPos.x -= 1
    //   for(var i = 0; i < 49; i++) {
    //     setTimeout(function(){
    //       cameraPos.x -= 1
    //     }, 60)
    //   }
    // })

    // btnRotateClockwise.addEventListener('mouseup', e => {
    //   cameraRot.x += 1
    //   for(var i = 0; i < 25; i++) {
    //     setTimeout(function(){
    //       cameraRot.x += 1
    //     }, 60)
    //   }
    // })

    // btnRotateAntiClockwise.addEventListener('mouseup', e => {
    //   cameraRot.x -= 1
    //   for(var i = 0; i < 25; i++) {
    //     setTimeout(function(){
    //       cameraRot.x -= 1
    //     }, 60)
    //   }
    // })

    // btnResetCamera.addEventListener('mouseup', e => {
    //   cameraRot.x = 0
    //   cameraRot.y = 0
    //   cameraPos.x = 0
    //   cameraPos.y = 0
    //   cameraZoom = initialCameraZoom
    // })

    
  }
  
}

const myClient2 = new VisClient()
// myClient.auth()
